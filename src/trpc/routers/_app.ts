import { inngest } from '@/inngest/client';
import { createTRPCRouter, premiumProcedure, protectedProcedure } from '../init';
import prisma from '@/lib/db';

export const appRouter = createTRPCRouter({

  testAi: premiumProcedure.mutation(async()=>{
   await inngest.send({
    name:"execute/ai",
   })
    return {success:true , message:"job queued"}
  }),
  getWorkflows: protectedProcedure.query(({ctx}) => {
      return prisma.workflow.findMany();
    }),
    createWorkflow:protectedProcedure.mutation(async ()=>{

      await inngest.send({
        name:"test/hello.world",
        data:{
          email:"pankaj@gmail.com",
        },
      });

      return {success:true , message:"job queued"}
    }),
});
export type AppRouter = typeof appRouter;