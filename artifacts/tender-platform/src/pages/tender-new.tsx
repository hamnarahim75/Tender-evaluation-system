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
import { ArrowLeft, Loader2 } from "lucide-react";
import { Link } from "wouter";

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

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      referenceNumber: "",
      department: "",
      description: "",
      documentText: "",
    },
  });

  function onSubmit(values: FormValues) {
    createTender.mutate({ data: values }, {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListTendersQueryKey() });
        toast({
          title: "Tender created",
          description: "Successfully created tender. You can now process it.",
        });
        setLocation(`/tenders/${data.id}`);
      },
      onError: () => {
        toast({
          title: "Error",
          description: "Failed to create tender. Please try again.",
          variant: "destructive",
        });
      }
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tenders">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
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
              <CardDescription>Enter the metadata and paste the raw text of the tender document for AI extraction.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Tender Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Supply of IT Equipment for Dept of Health" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="referenceNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reference Number</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., GOK/IT/2023-24/001" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="department"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Department</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Dept of Health" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Brief Description (Optional)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Summary of the procurement..." className="resize-none" rows={3} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="documentText"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Tender Document Text</FormLabel>
                      <FormDescription>Paste the full text of the tender document here. The AI will extract eligibility criteria from this text.</FormDescription>
                      <FormControl>
                        <Textarea 
                          placeholder="1. Minimum eligibility criteria...\n2. Financial requirements..." 
                          className="h-64 font-mono text-xs" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
            <CardFooter className="flex justify-end border-t pt-6">
              <Button type="button" variant="outline" className="mr-4" onClick={() => setLocation("/tenders")}>
                Cancel
              </Button>
              <Button type="submit" disabled={createTender.isPending}>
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
