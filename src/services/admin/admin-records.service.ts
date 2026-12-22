import "server-only";
import { DownloadFormat } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { paginate, pageFrom, param, type SearchParams } from "./admin-common";
const whereText = (q: string) => q ? { contains: q, mode: "insensitive" as const } : undefined;
export async function listDownloads(p: SearchParams, size: number) {
 const page=pageFrom(p), q=whereText(param(p,"q")), format=param(p,"format");
 const where={...(q?{OR:[{id:q},{fileKey:q},{card:{title:q}},{cardId:q}]}:{}),...(format==="PNG"||format==="PDF"?{format:format as DownloadFormat}: {})};
 const [items,total]=await Promise.all([prisma.download.findMany({where,orderBy:{downloadedAt:"desc"},skip:(page-1)*size,take:size,select:{id:true,format:true,fileKey:true,downloadedAt:true,card:{select:{id:true,title:true,origin:true}},guestSession:{select:{id:true}}}}),prisma.download.count({where})]);
 return paginate(items,total,page,size);
}
export async function listPayments(p: SearchParams,size: number) {
 const page=pageFrom(p),q=whereText(param(p,"q")),status=param(p,"status");
 const where={...(q?{OR:[{txRef:q},{providerTransactionId:q},{card:{title:q}}]}:{}),...( ["PENDING","COMPLETED","FAILED","EXPIRED","REFUNDED"].includes(status)?{status:status as "PENDING"|"COMPLETED"|"FAILED"|"EXPIRED"|"REFUNDED"}: {})};
 const [items,total]=await Promise.all([prisma.payment.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*size,take:size,select:{id:true,txRef:true,providerTransactionId:true,amount:true,currency:true,provider:true,status:true,createdAt:true,paidAt:true,card:{select:{id:true,title:true}},_count:{select:{webhookEvents:true}}}}),prisma.payment.count({where})]); return paginate(items,total,page,size);
}
export async function listGenerations(p: SearchParams,size: number) {
 const page=pageFrom(p),q=whereText(param(p,"q")),status=param(p,"status"),provider=param(p,"provider");
 const where={...(q?{OR:[{prompt:q},{model:q},{card:{title:q}}]}:{}),...( ["PENDING","PROCESSING","COMPLETED","FAILED"].includes(status)?{status:status as "PENDING"|"PROCESSING"|"COMPLETED"|"FAILED"}:{}),...(provider?{provider:{contains:provider,mode:"insensitive" as const}}:{})};
 const [items,total]=await Promise.all([prisma.aIGeneration.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*size,take:size,select:{id:true,kind:true,prompt:true,provider:true,model:true,status:true,resultImageKey:true,errorMessage:true,createdAt:true,completedAt:true,card:{select:{id:true,title:true}}}}),prisma.aIGeneration.count({where})]); return paginate(items,total,page,size);
}
export async function listSessions(p: SearchParams,size: number) {
 const page=pageFrom(p),q=param(p,"q"); const where={...(q?{id:{contains:q}}:{})};
 const [items,total]=await Promise.all([prisma.guestSession.findMany({where,orderBy:{lastSeenAt:"desc"},skip:(page-1)*size,take:size,select:{id:true,createdAt:true,lastSeenAt:true,expiresAt:true,revokedAt:true,_count:{select:{cards:true,downloads:true}}}}),prisma.guestSession.count({where})]);return paginate(items,total,page,size);
}
export async function listUsers(p: SearchParams,size: number) {
 const page=pageFrom(p),q=whereText(param(p,"q")); const where=q?{OR:[{email:q},{name:q}]}:{};
 const [items,total]=await Promise.all([prisma.user.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*size,take:size,select:{id:true,email:true,name:true,role:true,isActive:true,lastLoginAt:true,createdAt:true,_count:{select:{sessions:true}}}}),prisma.user.count({where})]);return paginate(items,total,page,size);
}
export async function getPayment(id:string){return prisma.payment.findUnique({where:{id},include:{card:{select:{id:true,title:true}},webhookEvents:{orderBy:{receivedAt:"desc"},select:{id:true,eventType:true,signatureVerified:true,processedAt:true,receivedAt:true}}}})}
export async function getGeneration(id:string){return prisma.aIGeneration.findUnique({where:{id},include:{card:{select:{id:true,title:true}}}})}
