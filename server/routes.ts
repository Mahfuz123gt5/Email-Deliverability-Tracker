
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { EmailVerifier } from "./lib/email-verifier";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  const verifier = new EmailVerifier();

  app.post(api.verify.single.path, async (req, res) => {
    try {
      const input = api.verify.single.input.parse(req.body);
      
      // Perform verification
      const result = await verifier.verifyEmail(input.email);
      
      res.json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      } else {
        console.error("Verification error:", err);
        res.status(500).json({ message: "Internal verification error" });
      }
    }
  });

  app.post(api.verify.bulk.path, async (req, res) => {
    try {
      const input = api.verify.bulk.input.parse(req.body);
      
      // Limit batch size for safety
      if (input.emails.length > 50) {
        return res.status(400).json({ message: "Batch size limited to 50 emails for demo" });
      }

      const results = await Promise.all(
        input.emails.map(email => verifier.verifyEmail(email))
      );

      const response = {
        results,
        total: results.length,
        valid_count: results.filter(r => r.status === "valid").length,
        risky_count: results.filter(r => r.status === "risky").length,
        invalid_count: results.filter(r => r.status === "invalid").length,
      };

      res.json(response);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      } else {
        console.error("Bulk verification error:", err);
        res.status(500).json({ message: "Internal verification error" });
      }
    }
  });

  return httpServer;
}
