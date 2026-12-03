import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCandidateSession } from '@/server/candidate-auth/session';
import { sameOriginRequest } from '@/server/candidate-auth/validation';
import { isProfileSection, parseProfileEntry, type ProfileSection } from '@/lib/candidate-profile-fields';
const headers={'Cache-Control':'private, no-store'};
const kinds={experience:'EXPERIENCE',education:'EDUCATION',skills:'SKILL',projects:'PROJECT',certifications:'CERTIFICATION',languages:'LANGUAGE'} as const;
export async function POST(request:Request){
 if(!(await sameOriginRequest(request)))return NextResponse.json({error:'Invalid origin.'},{status:403,headers});
 const session=await getCandidateSession();
 if(!session)return NextResponse.json({error:'Sign in required.'},{status:401,headers});
 const accountId=session.candidateAccount.id;
 let raw: unknown;try{raw=await request.json();}catch{return NextResponse.json({error:'Invalid JSON.'},{status:400,headers});}
 if(!raw || typeof raw !== 'object' || Array.isArray(raw))return NextResponse.json({error:'Invalid operation.'},{status:400,headers});
 const body=raw as Record<string,unknown>;
 if(!isProfileSection(body.section)||typeof body.action!=='string'||!['create','update','delete','confirm'].includes(body.action))return NextResponse.json({error:'Invalid operation.'},{status:400,headers});
 const section: ProfileSection=body.section;
 const action=body.action;
 const id=body.id;
 if(action!=='create'&&(typeof id!=='string'||!id||id.length>100))return NextResponse.json({error:'Invalid entry.'},{status:400,headers});
 const data=action==='create'||action==='update'?parseProfileEntry(section,body.values):null;
 if((action==='create'||action==='update')&&!data)return NextResponse.json({error:'Check the entry fields.'},{status:400,headers});
 try{
 const result=await db.$transaction(async tx=>{
 const profile=action==='create'?await tx.candidateProfile.upsert({where:{candidateAccountId:accountId},create:{candidateAccountId:accountId},update:{}}):await tx.candidateProfile.findUnique({where:{candidateAccountId:accountId}});
 if(!profile)return false;
 const where={id:id as string,candidateProfileId:profile.id};
 // Each delegate is selected exclusively from the validated section allowlist.
 const delegate=({experience:tx.candidateExperience,education:tx.candidateEducation,skills:tx.candidateSkill,projects:tx.candidateProject,certifications:tx.candidateCertification,languages:tx.candidateLanguage})[section] as unknown as {
 create(args:{data:Record<string,unknown>}):Promise<{id:string}>;
 updateMany(args:{where:Record<string,unknown>;data:Record<string,unknown>}):Promise<{count:number}>;
 deleteMany(args:{where:Record<string,unknown>}):Promise<{count:number}>;
 findFirst(args:{where:Record<string,unknown>;select:{id:true}}):Promise<{id:string}|null>;
 };
 let entityId:string=typeof id==='string'?id:'';
 if(action==='create'){entityId=(await delegate.create({data:{...data,candidateProfileId:profile.id}})).id;}
 else if(action==='update'){if(!(await delegate.updateMany({where,data:data!})).count)return false;}
 else if(action==='delete'){if(!(await delegate.deleteMany({where})).count)return false;}
 else if(!await delegate.findFirst({where,select:{id:true}}))return false;
 const reviewWhere={candidateAccountId:accountId,candidateProfileId:profile.id,entityType:kinds[section],entityId};
 if(action==='delete'){await tx.candidateProfileFieldReview.deleteMany({where:reviewWhere});}
 else {
 const reviewData={reviewStatus:'CONFIRMED' as const,confirmedAt:new Date(),...(action==='confirm'?{}:{dataSource:action==='create'?'CANDIDATE_ENTERED' as const:'CANDIDATE_EDITED' as const})};
 await tx.candidateProfileFieldReview.updateMany({where:reviewWhere,data:reviewData});
 if(action!=='confirm'){
 const key={candidateProfileId:profile.id,entityType:kinds[section],entityId,fieldKey:section==='skills'?'name':'*'};
 await tx.candidateProfileFieldReview.upsert({where:{candidateProfileId_entityType_entityId_fieldKey:key},create:{...key,candidateAccountId:accountId,reviewStatus:'CONFIRMED',confirmedAt:new Date(),dataSource:action==='create'?'CANDIDATE_ENTERED':'CANDIDATE_EDITED'},update:reviewData});
 }
 }
 return true;
 },{isolationLevel:'Serializable'});
 return NextResponse.json(result?{ok:true}:{error:'Entry not found.'},{status:result?200:404,headers});
 }catch{return NextResponse.json({error:'Unable to save entry. Check for duplicates or retry.'},{status:409,headers});}
}
