import type { Prisma, InterviewState } from '@prisma/client';
import { db } from '@/lib/db';
import { actorOf, emitEvent } from '@/server/events';
import { buildOpportunityVars, sendEmail } from '@/server/email';
import { buildInterviewIcs } from '@/server/ics';
import type { SessionContext } from '@/lib/session';

export type ScheduleInterviewInput = {
  opportunityId: string;
  title: string;
  startAt: Date;
  durationMins: number;
  location?: string;
  panelistIds: string[];
  /** Copied from an interview-plan step; shown to panelists on the kit page. */
  focusAreas?: string[];
};

function requireInterviewManager(ctx: SessionContext) {
  if (!['SUPER_ADMIN','ADMIN','TEAM_MEMBER'].includes(ctx.accessRole)) throw new Error('Forbidden');
}
async function validateSlot(tx: Prisma.TransactionClient, orgId: string, opportunityId: string, startAt: Date, durationMins: number, panelistIds: string[], excludeId?: string) {
  if (!Number.isFinite(startAt.getTime()) || !Number.isInteger(durationMins) || durationMins < 15 || durationMins > 480) throw new Error('Invalid interview time or duration');
  if (!panelistIds.length || panelistIds.length > 50) throw new Error('Select interviewers');
  const panelists = await tx.user.findMany({where:{orgId,id:{in:panelistIds},deactivatedAt:null}});
  if (panelists.length !== new Set(panelistIds).size) throw new Error('Invalid interviewer');
  const end = new Date(startAt.getTime()+durationMins*60000);
  const existing = await tx.interview.findMany({where:{orgId,state:'SCHEDULED',id:excludeId?{not:excludeId}:undefined,startAt:{lt:end},OR:[{opportunityId},{panelists:{some:{id:{in:panelistIds}}}}]},select:{startAt:true,durationMins:true}});
  if (existing.some(i=>i.startAt.getTime()+i.durationMins*60000>startAt.getTime())) throw new Error('Interview time conflicts with an existing booking');
  return panelists;
}

export async function scheduleInterview(ctx: SessionContext, input: ScheduleInterviewInput) {
  requireInterviewManager(ctx);
  const interview = await db.$transaction(async (tx) => {
    const opportunity = await tx.opportunity.findFirst({
      where: { id: input.opportunityId, orgId: ctx.orgId, status:'ACTIVE',contact:{orgId:ctx.orgId,isAnonymized:false},NOT:{candidateApplication:{is:{withdrawnAt:{not:null}}}} },
      include: { contact: true },
    });
    if (!opportunity) throw new Error('Opportunity not found');

    const panelists = await validateSlot(tx,ctx.orgId,opportunity.id,input.startAt,input.durationMins,input.panelistIds);

    const interview = await tx.interview.create({
      data: {
        orgId: ctx.orgId,
        opportunityId: opportunity.id,
        title: input.title,
        startAt: input.startAt,
        durationMins: input.durationMins,
        location: input.location || null,
        focusAreas: input.focusAreas ?? [],
        panelists: { connect: panelists.map((p) => ({ id: p.id })) },
      },
    });
    await emitEvent(tx, {
      orgId: ctx.orgId,
      ...actorOf(ctx),
      verb: 'interview.scheduled',
      subjectType: 'opportunity',
      subjectId: opportunity.id,
      payload: {
        contactName: opportunity.contact.name,
        title: input.title,
        startAt: input.startAt.toISOString(),
        panel: panelists.map((p) => p.name),
      },
    });
    return interview;
  },{isolationLevel:'Serializable'});

  // Automated candidate confirmation (org setting)
  await sendInterviewConfirmation({
    orgId: ctx.orgId,
    actorId: ctx.userId,
    interviewId: interview.id,
    opportunityId: input.opportunityId,
    title: input.title,
    startAt: input.startAt,
    durationMins: input.durationMins,
    location: input.location,
  });

  return interview;
}

/**
 * Send the org's automated interview-confirmation email (with ICS attached)
 * to the candidate, if the org has one configured. Shared by recruiter-driven
 * scheduling and candidate self-scheduling.
 */
export async function sendInterviewConfirmation(input: {
  orgId: string;
  actorId: string | null;
  interviewId: string;
  opportunityId: string;
  title: string;
  startAt: Date;
  durationMins: number;
  location?: string;
}) {
  const org = await db.organization.findUnique({ where: { id: input.orgId } });
  if (!org?.autoInterviewTemplateId) return;
  const template = await db.emailTemplate.findFirst({
    where: { id: org.autoInterviewTemplateId, orgId: input.orgId },
  });
  const { vars, toEmail, contactId } = await buildOpportunityVars(input.opportunityId, {
    interview_title: input.title,
    interview_time: input.startAt.toLocaleString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }),
  });
  if (!template || !toEmail) return;
  await sendEmail({
    orgId: input.orgId,
    actorId: input.actorId ?? undefined,
    contactId,
    opportunityId: input.opportunityId,
    templateId: template.id,
    toEmail,
    subject: template.subject,
    body: template.body,
    vars,
    attachments: [
      {
        filename: 'interview.ics',
        content: buildInterviewIcs({
          uid: input.interviewId,
          title: `${input.title} — ${vars.company_name}`,
          startAt: input.startAt,
          durationMins: input.durationMins,
          location: input.location,
          organizerName: vars.company_name,
          description: `Interview for ${vars.job_title} at ${vars.company_name}.`,
        }),
        contentType: 'text/calendar; method=PUBLISH',
      },
    ],
  });
}

// ---------- Interview plans (per-posting) ----------

export async function createPlanStep(
  ctx: SessionContext,
  input: { postingId: string; title: string; durationMins: number; focusAreas: string[] },
) {
  const posting = await db.posting.findFirst({
    where: { id: input.postingId, orgId: ctx.orgId },
  });
  if (!posting) throw new Error('Posting not found');
  const last = await db.interviewPlanStep.findFirst({
    where: { postingId: posting.id },
    orderBy: { order: 'desc' },
  });
  return db.interviewPlanStep.create({
    data: {
      orgId: ctx.orgId,
      postingId: posting.id,
      title: input.title,
      durationMins: input.durationMins,
      focusAreas: input.focusAreas.slice(0, 8),
      order: (last?.order ?? -1) + 1,
    },
  });
}

export async function deletePlanStep(ctx: SessionContext, stepId: string) {
  await db.interviewPlanStep.deleteMany({ where: { id: stepId, orgId: ctx.orgId } });
}

export async function setInterviewState(
  ctx: SessionContext,
  interviewId: string,
  state: InterviewState,
) {
  requireInterviewManager(ctx);
  return db.$transaction(async (tx) => {
    const interview = await tx.interview.findFirst({
      where: { id: interviewId, orgId: ctx.orgId, opportunity:{orgId:ctx.orgId,contact:{orgId:ctx.orgId}} },
      include: { opportunity: { include: { contact: true } } },
    });
    if (!interview) throw new Error('Interview not found');

    if (interview.state === state) return interview;
    if (interview.state !== 'SCHEDULED' || state === 'SCHEDULED') throw new Error('Invalid interview state transition');
    const updated = await tx.interview.update({
      where: { id: interview.id },
      data: { state },
    });
    await emitEvent(tx, {
      orgId: ctx.orgId,
      ...actorOf(ctx),
      verb: state === 'CANCELED' ? 'interview.canceled' : 'interview.completed',
      subjectType: 'opportunity',
      subjectId: interview.opportunityId,
      payload: { contactName: interview.opportunity.contact.name, title: interview.title },
    });
    return updated;
  },{isolationLevel:'Serializable'});
}

export async function rescheduleInterview(ctx: SessionContext, id: string, startAt: Date, durationMins: number, panelistIds: string[]) {
  requireInterviewManager(ctx);
  return db.$transaction(async tx=>{
    const interview=await tx.interview.findFirst({where:{id,orgId:ctx.orgId,state:'SCHEDULED',opportunity:{orgId:ctx.orgId,status:'ACTIVE',contact:{orgId:ctx.orgId,isAnonymized:false},NOT:{candidateApplication:{is:{withdrawnAt:{not:null}}}}}}});
    if(!interview) throw new Error('Interview unavailable');
    await validateSlot(tx,ctx.orgId,interview.opportunityId,startAt,durationMins,panelistIds,id);
    const updated=await tx.interview.update({where:{id,orgId:ctx.orgId},data:{startAt,durationMins,panelists:{set:panelistIds.map(id=>({id}))}}});
    await emitEvent(tx,{orgId:ctx.orgId,...actorOf(ctx),verb:'interview.rescheduled',subjectType:'opportunity',subjectId:interview.opportunityId,payload:{interviewId:id,startAt:startAt.toISOString(),previousStartAt:interview.startAt.toISOString()}});
    return updated;
  },{isolationLevel:'Serializable'});
}
