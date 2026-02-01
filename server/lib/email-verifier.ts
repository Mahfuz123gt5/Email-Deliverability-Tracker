
import dns from 'dns/promises';
import net from 'net';
import { disposableDomains, roleBasedPrefixes } from './lists';
import { type VerificationResult } from '@shared/schema';

export class EmailVerifier {
  private readonly TIMEOUT = 5000; // 5 seconds per socket op
  private readonly DEFAULT_SENDER = 'verifier@example.com'; // Use a neutral sender
  private readonly HELO_DOMAIN = 'example.com';

  async verifyEmail(email: string): Promise<VerificationResult> {
    const start = Date.now();
    const parts = email.split('@');
    
    // 1. Syntax Check
    const syntaxValid = this.checkSyntax(email);
    if (!syntaxValid || parts.length !== 2) {
      return this.buildResult({ email, syntax_valid: false, status: 'invalid', score: 0 });
    }

    const [user, domain] = parts;

    // 2. Disposable & Role Check
    const isDisposable = disposableDomains.has(domain.toLowerCase());
    const isRoleBased = roleBasedPrefixes.has(user.toLowerCase());

    if (isDisposable) {
      return this.buildResult({ 
        email, 
        syntax_valid: true, 
        disposable: true, 
        status: 'invalid', 
        score: 10 // Penalize heavily
      });
    }

    try {
      // 3. DNS & MX Check
      const mxRecords = await this.resolveMxRecords(domain);
      
      if (mxRecords === null) {
        return this.buildResult({
          email,
          syntax_valid: true,
          domain_exists: false,
          mx_found: false,
          status: 'invalid',
          score: 20 // Only syntax valid
        });
      }

      if (mxRecords.length === 0) {
        return this.buildResult({
          email,
          syntax_valid: true,
          domain_exists: true,
          mx_found: false,
          status: 'invalid',
          score: 35 // Syntax + Domain
        });
      }

      // Sort by priority
      const sortedMx = mxRecords.sort((a, b) => a.priority - b.priority);
      const targetMx = sortedMx[0].exchange;

      // 4. SMTP Handshake
      const smtpResult = await this.checkSmtp(targetMx, email);

      // 5. Catch-All Detection (Only if SMTP accepted the first one)
      let isCatchAll = false;
      if (smtpResult.status === 'accepted') {
        const randomUser = `test_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        const catchAllCheck = await this.checkSmtp(targetMx, `${randomUser}@${domain}`);
        if (catchAllCheck.status === 'accepted') {
          isCatchAll = true;
        }
      }

      // 6. Calculate Score
      let score = 0;
      if (syntaxValid) score += 20;
      if (mxRecords.length > 0) score += 35; // Domain + MX
      if (smtpResult.status === 'accepted') score += 30;
      if (!isDisposable) score += 10;
      if (!isRoleBased) score += 5;
      
      // Penalties
      if (isCatchAll) score -= 15; // Catch-alls are risky
      if (smtpResult.status === 'rejected') score = 0; // Hard fail

      // Determine Status
      let status: 'valid' | 'risky' | 'invalid' = 'valid';
      if (score < 70) status = 'invalid';
      else if (score < 90) status = 'risky';

      return {
        email,
        syntax_valid: true,
        domain_exists: true,
        mx_found: true,
        smtp_status: smtpResult.status,
        deliverable: smtpResult.status === 'accepted' && !isCatchAll,
        catch_all: isCatchAll,
        role_based: isRoleBased,
        disposable: false,
        score: Math.max(0, Math.min(100, score)),
        status,
        details: {
          smtp_response: smtpResult.response,
          mx_records: sortedMx.map(mx => mx.exchange),
        }
      };

    } catch (error) {
      // DNS resolution failed or other network error
      console.error(`Verification failed for ${email}:`, error);
      return this.buildResult({
        email,
        syntax_valid: true,
        domain_exists: false,
        mx_found: false,
        status: 'invalid',
        score: 20, // Only syntax valid
        details: { error: (error as Error).message }
      });
    }
  }

  private checkSyntax(email: string): boolean {
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return emailRegex.test(email);
  }

  private async resolveMxRecords(domain: string): Promise<dns.MxRecord[] | null> {
    try {
      return await dns.resolveMx(domain);
    } catch (err: any) {
      if (err.code === 'ENODATA') {
        return []; // Domain exists, no MX
      }
      if (err.code === 'ENOTFOUND') {
        return null; // Domain does not exist
      }
      throw err;
    }
  }

  private async checkSmtp(host: string, email: string): Promise<{ status: 'accepted' | 'rejected' | 'unknown' | 'graylisted', response?: string }> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let response = '';
      let status: 'accepted' | 'rejected' | 'unknown' | 'graylisted' = 'unknown';
      let step = 0; // 0: Connect, 1: HELO, 2: MAIL FROM, 3: RCPT TO

      socket.setTimeout(this.TIMEOUT);

      const cleanup = () => {
        socket.destroy();
      };

      socket.on('connect', () => {
        // Wait for greeting
      });

      socket.on('data', (data) => {
        const msg = data.toString();
        response += msg;

        const code = parseInt(msg.substring(0, 3));
        
        if (step === 0 && (code === 220)) {
          // Greeting received, send HELO
          step++;
          socket.write(`HELO ${this.HELO_DOMAIN}\r\n`);
        } else if (step === 1 && (code === 250)) {
          // HELO accepted, send MAIL FROM
          step++;
          socket.write(`MAIL FROM:<${this.DEFAULT_SENDER}>\r\n`);
        } else if (step === 2 && (code === 250)) {
          // MAIL FROM accepted, send RCPT TO
          step++;
          socket.write(`RCPT TO:<${email}>\r\n`);
        } else if (step === 3) {
          // RCPT TO response
          if (code === 250) {
            status = 'accepted';
          } else if (code >= 400 && code < 500) {
             // 4xx is usually temp fail / graylisting
             status = 'graylisted';
          } else if (code >= 500) {
            status = 'rejected';
          }
          cleanup();
          resolve({ status, response: msg.trim() });
        } else {
            // Unexpected response or error
            if (code >= 400) {
                status = code >= 500 ? 'rejected' : 'graylisted';
                cleanup();
                resolve({ status, response: msg.trim() });
            }
        }
      });

      socket.on('error', (err) => {
        cleanup();
        resolve({ status: 'unknown', response: err.message });
      });

      socket.on('timeout', () => {
        cleanup();
        resolve({ status: 'unknown', response: 'Connection timed out' });
      });
    });
  }

  private buildResult(overrides: Partial<VerificationResult>): VerificationResult {
    const defaults: VerificationResult = {
      email: '',
      syntax_valid: false,
      domain_exists: false,
      mx_found: false,
      smtp_status: 'unknown',
      deliverable: false,
      catch_all: false,
      role_based: false,
      disposable: false,
      score: 0,
      status: 'invalid'
    };
    return { ...defaults, ...overrides };
  }
}
