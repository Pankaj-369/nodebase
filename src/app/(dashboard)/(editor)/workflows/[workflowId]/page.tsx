import { WorkflowEditor } from "@/features/workflows/components/workflow-editor";

interface PageProps{
    params : Promise<{
        workflowId:string;
    }>
};

const page = async({params}: PageProps) => {
  const {workflowId} = await params;
  return <WorkflowEditor workflowId={workflowId} />;
}

export default page
