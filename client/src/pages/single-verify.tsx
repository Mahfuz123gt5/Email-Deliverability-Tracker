import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { 
  CheckCircle2, XCircle, AlertCircle, Mail, Server, 
  Shield, AlertTriangle, ChevronDown, ChevronUp 
} from "lucide-react";

import { useSingleVerify } from "@/hooks/use-verify";
import { Layout } from "@/components/layout";
import { ScoreGauge } from "@/components/score-gauge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { singleVerifySchema } from "@shared/schema";

type FormValues = z.infer<typeof singleVerifySchema>;

export default function SingleVerifyPage() {
  const [isOpen, setIsOpen] = useState(false);
  const verifyMutation = useSingleVerify();

  const form = useForm<FormValues>({
    resolver: zodResolver(singleVerifySchema),
    defaultValues: { email: "" },
  });

  const onSubmit = (data: FormValues) => {
    verifyMutation.mutate(data);
  };

  const result = verifyMutation.data;
  const isLoading = verifyMutation.isPending;

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Hero Section */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold font-display tracking-tight text-gradient">
            Verify Email Deliverability
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Validate email addresses in real-time. Check syntax, MX records, and SMTP connection to ensure your messages land in the inbox.
          </p>
        </div>

        {/* Input Card */}
        <Card className="p-8 shadow-xl shadow-primary/5 border-primary/10 bg-white/80 backdrop-blur">
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col md:flex-row gap-4 items-start">
            <div className="flex-1 w-full space-y-2">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                <Input
                  {...form.register("email")}
                  placeholder="Enter email address (e.g., name@company.com)"
                  className="pl-10 py-6 text-lg rounded-xl border-2 focus:ring-4 focus:ring-primary/10 transition-all bg-white"
                />
              </div>
              {form.formState.errors.email && (
                <p className="text-sm text-destructive font-medium pl-1">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
            <Button 
              type="submit" 
              size="lg" 
              className="w-full md:w-auto py-6 px-8 text-lg font-semibold rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:translate-y-[-2px] transition-all"
              disabled={isLoading}
            >
              {isLoading ? "Verifying..." : "Verify Email"}
            </Button>
          </form>
        </Card>

        {/* Results Section */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
              className="grid md:grid-cols-3 gap-8"
            >
              {/* Score Card */}
              <Card className="col-span-1 p-6 flex items-center justify-center bg-white shadow-lg border-border/50">
                <ScoreGauge score={result.score} />
              </Card>

              {/* Details List */}
              <Card className="col-span-1 md:col-span-2 p-6 bg-white shadow-lg border-border/50">
                <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  Verification Details
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <CheckItem 
                    label="Syntax Valid" 
                    status={result.syntax_valid} 
                    icon={CheckCircle2} 
                  />
                  <CheckItem 
                    label="MX Records Found" 
                    status={result.mx_found} 
                    icon={Server} 
                  />
                  <CheckItem 
                    label="Deliverable" 
                    status={result.deliverable} 
                    icon={Mail} 
                  />
                  <CheckItem 
                    label="Not Disposable" 
                    status={!result.disposable} 
                    icon={AlertCircle} 
                  />
                  <CheckItem 
                    label="Not Role-based" 
                    status={!result.role_based} 
                    icon={Shield} 
                  />
                  <CheckItem 
                    label="Not Catch-all" 
                    status={!result.catch_all} 
                    icon={AlertTriangle} 
                  />
                </div>

                {/* Technical Collapsible */}
                <div className="mt-8 pt-6 border-t">
                  <Collapsible open={isOpen} onOpenChange={setIsOpen}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full flex justify-between items-center text-muted-foreground hover:text-foreground">
                        <span className="text-sm font-medium">Technical Details</span>
                        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-4 mt-4 text-sm font-mono bg-muted/30 p-4 rounded-lg">
                      <div>
                        <span className="font-semibold text-xs uppercase text-muted-foreground block mb-1">SMTP Status</span>
                        <p className={result.smtp_status === "accepted" ? "text-green-600" : "text-yellow-600"}>
                          {result.smtp_status.toUpperCase()}
                        </p>
                      </div>
                      
                      {result.details?.smtp_response && (
                         <div>
                           <span className="font-semibold text-xs uppercase text-muted-foreground block mb-1">SMTP Response</span>
                           <p className="break-all text-xs">{result.details.smtp_response}</p>
                         </div>
                      )}

                      {result.details?.mx_records && (
                        <div>
                          <span className="font-semibold text-xs uppercase text-muted-foreground block mb-1">MX Records</span>
                          <ul className="list-disc pl-4 space-y-1">
                            {result.details.mx_records.map((mx, idx) => (
                              <li key={idx} className="text-xs break-all">{mx}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}

function CheckItem({ label, status, icon: Icon }: { label: string, status: boolean, icon: any }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/10 hover:bg-muted/30 transition-colors">
      <div className={`p-2 rounded-full ${status ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
        {status ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      </div>
      <span className="font-medium text-sm">{label}</span>
    </div>
  );
}
