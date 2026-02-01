import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Layers, Download, AlertCircle, FileText, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";

import { useBulkVerify } from "@/hooks/use-verify";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { bulkVerifySchema } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

type FormValues = {
  rawEmails: string;
};

// Frontend validation before splitting
const formSchema = z.object({
  rawEmails: z.string().min(5, "Please enter at least one email"),
});

export default function BulkVerifyPage() {
  const verifyMutation = useBulkVerify();
  const [csvContent, setCsvContent] = useState<string>("");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { rawEmails: "" },
  });

  const onSubmit = (data: FormValues) => {
    const emails = data.rawEmails
      .split(/[\n,]+/)
      .map(e => e.trim())
      .filter(e => e.length > 0 && e.includes('@')); // basic client-side filter
    
    if (emails.length === 0) {
      form.setError("rawEmails", { message: "No valid emails found" });
      return;
    }

    if (emails.length > 50) {
      form.setError("rawEmails", { message: "Please limit to 50 emails at a time for the demo." });
      return;
    }

    verifyMutation.mutate({ emails });
  };

  const handleExport = () => {
    if (!verifyMutation.data) return;
    
    const headers = ["Email", "Score", "Status", "Deliverable", "Disposable"];
    const rows = verifyMutation.data.results.map(r => [
      r.email,
      r.score,
      r.status,
      r.deliverable,
      r.disposable
    ]);
    
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `verification-results-${Date.now()}.csv`;
    a.click();
  };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold font-display tracking-tight">Bulk Verification</h1>
            <p className="text-muted-foreground">Paste a list of emails to verify them in batch.</p>
          </div>
          {verifyMutation.data && (
             <Button onClick={handleExport} variant="outline" className="gap-2">
               <Download className="w-4 h-4" /> Export CSV
             </Button>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Input Section */}
          <Card className="lg:col-span-1 p-6 h-fit shadow-lg bg-white/80 backdrop-blur">
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  Email List
                </label>
                <Textarea
                  {...form.register("rawEmails")}
                  placeholder="Paste emails here (one per line)...&#10;alice@example.com&#10;bob@company.com"
                  className="min-h-[300px] font-mono text-sm resize-none focus:ring-primary/20"
                />
                {form.formState.errors.rawEmails && (
                  <p className="text-xs text-destructive font-medium">
                    {form.formState.errors.rawEmails.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">Max 50 emails per batch.</p>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-md"
                disabled={verifyMutation.isPending}
              >
                {verifyMutation.isPending ? (
                  <>Processing List...</>
                ) : (
                  <>
                    <Layers className="w-4 h-4 mr-2" /> Verify List
                  </>
                )}
              </Button>
            </form>
          </Card>

          {/* Results Section */}
          <div className="lg:col-span-2 space-y-6">
            {verifyMutation.isPending && (
              <div className="flex flex-col items-center justify-center h-64 border rounded-xl bg-white/50 animate-pulse">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-muted-foreground font-medium">Processing your list...</p>
                <p className="text-xs text-muted-foreground mt-1">This may take a few seconds depending on list size</p>
              </div>
            )}

            {verifyMutation.error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{verifyMutation.error.message}</AlertDescription>
              </Alert>
            )}

            {verifyMutation.data && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-xl shadow-lg border overflow-hidden"
              >
                {/* Stats Header */}
                <div className="grid grid-cols-3 divide-x border-b bg-muted/20">
                  <div className="p-4 text-center">
                    <p className="text-xs font-medium text-muted-foreground uppercase">Valid</p>
                    <p className="text-2xl font-bold text-green-600">{verifyMutation.data.valid_count}</p>
                  </div>
                  <div className="p-4 text-center">
                    <p className="text-xs font-medium text-muted-foreground uppercase">Risky</p>
                    <p className="text-2xl font-bold text-yellow-600">{verifyMutation.data.risky_count}</p>
                  </div>
                  <div className="p-4 text-center">
                    <p className="text-xs font-medium text-muted-foreground uppercase">Invalid</p>
                    <p className="text-2xl font-bold text-red-600">{verifyMutation.data.invalid_count}</p>
                  </div>
                </div>

                <div className="max-h-[600px] overflow-auto">
                  <Table>
                    <TableHeader className="bg-muted/10 sticky top-0 backdrop-blur z-10">
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead className="w-[100px]">Status</TableHead>
                        <TableHead className="w-[80px] text-right">Score</TableHead>
                        <TableHead className="w-[100px] text-center">Deliverable</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {verifyMutation.data.results.map((result, idx) => (
                        <TableRow key={idx} className="hover:bg-muted/5">
                          <TableCell className="font-medium font-mono text-sm">{result.email}</TableCell>
                          <TableCell>
                            <Badge 
                              variant="outline" 
                              className={
                                result.status === "valid" ? "border-green-200 bg-green-50 text-green-700" :
                                result.status === "risky" ? "border-yellow-200 bg-yellow-50 text-yellow-700" :
                                "border-red-200 bg-red-50 text-red-700"
                              }
                            >
                              {result.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-bold text-muted-foreground">
                            {result.score}
                          </TableCell>
                          <TableCell className="text-center">
                            {result.deliverable ? 
                              <CheckCircle2 className="w-5 h-5 text-green-500 mx-auto" /> : 
                              <XCircle className="w-5 h-5 text-red-400 mx-auto" />
                            }
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </motion.div>
            )}

            {!verifyMutation.data && !verifyMutation.isPending && (
              <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-xl border-muted-foreground/20">
                <Layers className="w-12 h-12 text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground font-medium">No results yet</p>
                <p className="text-sm text-muted-foreground/70">Enter emails on the left to start verification</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
