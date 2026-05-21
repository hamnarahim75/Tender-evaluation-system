import { useLocation } from "wouter";
import { useCreateTender, getListTendersQueryKey } from "@workspace/api-client-react";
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
import { ArrowLeft, Loader2, Upload, FileText, X } from "lucide-react";
import { Link } from "wouter";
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
  title: z.string().min(5, "Title must be at least 5 characters"),
  referenceNumber: z.string().min(2, "Reference number is required"),
  department: z.string().optional(),
  description: z.string().optional(),
  documentText: z.string().min(50, "Document text is required for AI processing (min 50 chars)"),
});

type FormValues = z.infer<typeof formSchema>;

export default function TenderNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createTender = useCreateTender();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", referenceNumber: "", department: "", description: "", documentText: "" },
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
    createTender.mutate({ data: values }, {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListTendersQueryKey() });
        toast({ title: "Tender created", description: "Successfully created tender. You can now process it." });
        setLocation(`/tenders/${data.id}`);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to create tender. Please try again.", variant: "destructive" });
      }
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tenders">
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Create Tender</h1>
          <p className="text-muted-foreground mt-1">Add a new procurement document to the system.</p>
        </div>
      </div>

      <Card>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardHeader>
              <CardTitle>Tender Details</CardTitle>
              <CardDescription>Enter tender metadata, then upload a document or paste the text directly.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Tender Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Supply of IT Equipment for Dept of Health" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="referenceNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reference Number</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., GOK/IT/2023-24/001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="department" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Dept of Health" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Brief Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Summary of the procurement..." className="resize-none" rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* File upload zone */}
                <div className="md:col-span-2">
                  <p className="text-sm font-medium mb-1.5">Tender Document</p>
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload a PDF, DOC, DOCX, or TXT file — text will be extracted automatically. Or paste the document text directly below.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_EXT}
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {uploadedFile ? (
                    <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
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
                        "w-full flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed rounded-xl",
                        "text-muted-foreground hover:text-foreground hover:border-emerald-400 hover:bg-emerald-50/50",
                        "transition-colors cursor-pointer"
                      )}
                    >
                      <Upload className="h-8 w-8" />
                      <span className="text-sm font-medium">Click to upload document</span>
                      <span className="text-xs">PDF, DOC, DOCX, TXT — up to 20 MB</span>
                    </button>
                  )}
                </div>

                <FormField control={form.control} name="documentText" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Document Text</FormLabel>
                    <FormDescription>
                      {uploadedFile ? "Extracted text from your uploaded document (you can edit if needed):" : "Or paste the full tender document text here for AI criteria extraction:"}
                    </FormDescription>
                    <FormControl>
                      <Textarea
                        placeholder={"1. Minimum eligibility criteria...\n2. Financial requirements..."}
                        className="h-64 font-mono text-xs"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
            <CardFooter className="flex justify-end border-t pt-6 gap-3">
              <Button type="button" variant="outline" onClick={() => setLocation("/tenders")}>Cancel</Button>
              <Button type="submit" disabled={createTender.isPending || uploading}>
                {createTender.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Tender
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
