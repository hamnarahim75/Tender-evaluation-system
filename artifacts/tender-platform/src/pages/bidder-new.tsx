import { useParams, useLocation, Link } from "wouter";
import { useCreateBidder, useGetTender, getListBiddersQueryKey, getGetTenderQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, Building2, Upload, FileText, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ACCEPTED_MIME = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];
const ACCEPTED_EXT = ".pdf,.doc,.docx,.txt";

const formSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  contactEmail: z.string().email("Invalid email address").optional().or(z.literal("")),
  documentText: z.string().min(30, "Please paste or upload the bidder document (min 30 chars)"),
});

type FormValues = z.infer<typeof formSchema>;

export default function BidderNew() {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: tender } = useGetTender(tenderId, { query: { enabled: !!tenderId, queryKey: getGetTenderQueryKey(tenderId) } });
  const createBidder = useCreateBidder();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { companyName: "", contactEmail: "", documentText: "" },
  });

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIME.includes(file.type)) {
      toast({ title: "Unsupported file", description: "Please upload a PDF, DOC, DOCX, or TXT file.", variant: "destructive" });
      return;
    }

    setUploadedFile(file);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/extract-text", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Extraction failed");
      form.setValue("documentText", json.text, { shouldValidate: true });
      toast({ title: "Text extracted", description: `${json.charCount.toLocaleString()} characters extracted from "${file.name}".` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not extract text from file.";
      toast({ title: "Upload failed", description: msg, variant: "destructive" });
      setUploadedFile(null);
    } finally {
      setUploading(false);
    }
  }

  function clearFile() {
    setUploadedFile(null);
    form.setValue("documentText", "");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onSubmit(values: FormValues) {
    createBidder.mutate(
      { id: tenderId, data: { ...values, contactEmail: values.contactEmail || undefined } },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: getListBiddersQueryKey(tenderId) });
          queryClient.invalidateQueries({ queryKey: getGetTenderQueryKey(tenderId) });
          toast({ title: "Bidder added", description: `${data.companyName} has been added to this tender.` });
          setLocation(`/tenders/${tenderId}`);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to add bidder. Please try again.", variant: "destructive" });
        },
      }
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/tenders/${tenderId}`}>
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Add Bidder</h1>
          <p className="text-muted-foreground mt-1">
            {tender ? (
              <>Adding submission for: <span className="font-semibold text-foreground">{tender.title}</span></>
            ) : "Submit a bidder for this tender"}
          </p>
        </div>
      </div>

      <Card>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Bidder Details
              </CardTitle>
              <CardDescription>
                Enter company information and upload or paste the bidder's submission document for AI evaluation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="companyName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., TechSolutions Pvt. Ltd." {...field} data-testid="input-company-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="contactEmail" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Email (Optional)</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="contact@company.com" {...field} data-testid="input-contact-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              {/* File upload */}
              <div>
                <p className="text-sm font-medium mb-1.5">Submission Document</p>
                <p className="text-sm text-muted-foreground mb-3">
                  Upload the bidder's submission document (PDF, DOC, DOCX, TXT) or paste the text below.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXT}
                  className="hidden"
                  onChange={handleFileChange}
                />
                {uploadedFile ? (
                  <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg mb-4">
                    <FileText className="h-5 w-5 text-emerald-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-emerald-900 truncate">{uploadedFile.name}</p>
                      <p className="text-xs text-emerald-600">
                        {(uploadedFile.size / 1024).toFixed(1)} KB
                        {uploading ? " — Extracting text..." : " — Text extracted"}
                      </p>
                    </div>
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-600 flex-shrink-0" />
                    ) : (
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-emerald-700 hover:text-red-600" onClick={clearFile}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "w-full flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed rounded-xl mb-4",
                      "text-muted-foreground hover:text-foreground hover:border-emerald-400 hover:bg-emerald-50/50",
                      "transition-colors cursor-pointer"
                    )}
                  >
                    <Upload className="h-7 w-7" />
                    <span className="text-sm font-medium">Click to upload submission document</span>
                    <span className="text-xs">PDF, DOC, DOCX, TXT — up to 20 MB</span>
                  </button>
                )}
              </div>

              <FormField control={form.control} name="documentText" render={({ field }) => (
                <FormItem>
                  <FormLabel>Submission Text</FormLabel>
                  <FormDescription>
                    {uploadedFile
                      ? "Extracted text from the uploaded document (you can edit if needed):"
                      : "Paste the full text of the bidder's submission. The AI will extract relevant information and evaluate eligibility."}
                  </FormDescription>
                  <FormControl>
                    <Textarea
                      placeholder={"Annual Turnover: ₹12 crore for FY 2022-23\nISO 9001:2015 Certificate No. XYZ-12345, valid until Dec 2025\nGST Registration: 29AAAAA0000A1Z5\n..."}
                      className="h-56 font-mono text-xs"
                      {...field}
                      data-testid="input-document-text"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="bg-muted/50 rounded-lg p-4 border border-dashed text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">What the AI looks for:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Annual turnover figures for the past 3 years</li>
                  <li>GST registration number and status</li>
                  <li>ISO or other certifications (numbers and validity dates)</li>
                  <li>List of similar projects completed (value, client, year)</li>
                  <li>Company registration or license information</li>
                </ul>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end border-t pt-6 gap-3">
              <Button type="button" variant="outline" onClick={() => setLocation(`/tenders/${tenderId}`)}>Cancel</Button>
              <Button type="submit" disabled={createBidder.isPending || uploading} data-testid="button-submit-bidder">
                {createBidder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add Bidder
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
