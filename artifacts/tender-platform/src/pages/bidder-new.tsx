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
import { ArrowLeft, Loader2, Building2 } from "lucide-react";

const formSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  contactEmail: z.string().email("Invalid email address").optional().or(z.literal("")),
  documentText: z.string().min(30, "Please paste the bidder document text (min 30 chars)"),
});

type FormValues = z.infer<typeof formSchema>;

export default function BidderNew() {
  const { id } = useParams<{ id: string }>();
  const tenderId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tender } = useGetTender(tenderId, { query: { enabled: !!tenderId, queryKey: getGetTenderQueryKey(tenderId) } });
  const createBidder = useCreateBidder();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      companyName: "",
      contactEmail: "",
      documentText: "",
    },
  });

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
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Add Bidder</h1>
          <p className="text-muted-foreground mt-1">
            {tender ? (
              <>Adding submission for: <span className="font-semibold text-foreground">{tender.title}</span></>
            ) : (
              "Submit a bidder for this tender"
            )}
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
                Enter company information and paste the bidder's submission document for AI evaluation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., TechSolutions Pvt. Ltd." {...field} data-testid="input-company-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Email (Optional)</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="contact@company.com" {...field} data-testid="input-contact-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="documentText"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bidder Submission Document</FormLabel>
                    <FormDescription>
                      Paste the full text of the bidder's submission. The AI will extract relevant information
                      (turnover, certifications, project history, registrations) and evaluate eligibility.
                    </FormDescription>
                    <FormControl>
                      <Textarea
                        placeholder="Annual Turnover: ₹12 crore for FY 2022-23&#10;ISO 9001:2015 Certificate No. XYZ-12345, valid until Dec 2025&#10;GST Registration: 29AAAAA0000A1Z5&#10;Similar Projects: Supply of IT equipment worth ₹3Cr to Dept of Education (2020), ..."
                        className="h-72 font-mono text-xs"
                        {...field}
                        data-testid="input-document-text"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="bg-muted/50 rounded-lg p-4 border border-dashed text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">What information to include:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Annual turnover figures for the past 3 years</li>
                  <li>GST registration number and status</li>
                  <li>ISO or other certifications (certificate numbers and validity dates)</li>
                  <li>List of similar projects completed (value, client, year)</li>
                  <li>Any other company registration or license information</li>
                </ul>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end border-t pt-6 gap-3">
              <Button type="button" variant="outline" onClick={() => setLocation(`/tenders/${tenderId}`)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createBidder.isPending} data-testid="button-submit-bidder">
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
