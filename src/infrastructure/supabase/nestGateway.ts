import type { NestGateway } from '../../application/ports';
import { isBirdColor, type Member } from '../../domain/nest/nest';
import type { SplitMode } from '../../domain/money/split';
import { done, fail, ok, type ErrorCode } from '../../domain/shared/result';
import type { Supabase } from './client';
import { changeOne, quiet, settle } from './request';

type MemberRow = { user_id: string; seat: 1 | 2; bird_name: string; bird_color: string; income: number; birthday: string | null };
type NestRow = { id: string; home_amount: number; saving_amount: number; split_mode: SplitMode; split_percent: number };
type ProfileRow = { full_name: string; phone: string | null; birth_date: string | null; payday: number | null; second_payday: number | null; privacy_version: string | null };

const JOIN_ERRORS: Record<string, ErrorCode> = { invalid: 'invite_invalid', locked: 'invite_locked', own_code: 'invite_own', already_paired: 'already_paired' };

const toMember = (row: MemberRow): Member => ({
  userId: row.user_id, seat: row.seat, income: row.income, birthday: row.birthday,
  bird: { name: row.bird_name, color: isBirdColor(row.bird_color) ? row.bird_color : 'azul' },
});

export function createNestGateway(db: Supabase): NestGateway {
  return {
    async load(userId) {
      const [members, nest, profile] = await Promise.all([
        settle(db.from('members').select('user_id, seat, bird_name, bird_color, income, birthday').overrideTypes<MemberRow[], { merge: false }>()),
        settle(db.from('nests').select('id, home_amount, saving_amount, split_mode, split_percent').single().overrideTypes<NestRow, { merge: false }>()),
        settle(db.from('profiles').select('full_name, phone, birth_date, payday, second_payday, privacy_version').single().overrideTypes<ProfileRow, { merge: false }>()),
      ]);
      if (!members.ok) return members;
      const all = (members.value ?? []).map(toMember), me = all.find((m) => m.userId === userId);
      // La sesión puede seguir viva un rato después de borrar la cuenta.
      if (!me) return fail('session_expired');
      if (!nest.ok) return nest;
      if (!profile.ok) return profile;
      if (!nest.value || !profile.value) return fail('unexpected');
      return ok({
        id: nest.value.id, me, partner: all.find((m) => m.userId !== userId) ?? null,
        plan: { homeAmount: nest.value.home_amount, savingAmount: nest.value.saving_amount, splitMode: nest.value.split_mode, splitPercent: nest.value.split_percent },
        profile: { fullName: profile.value.full_name, phone: profile.value.phone, birthDate: profile.value.birth_date, paydays: [profile.value.payday, profile.value.second_payday].filter((day) => day !== null), privacy: profile.value.privacy_version },
      });
    },
    saveBird: (userId, bird) => quiet(db.from('members').update({ bird_name: bird.name, bird_color: bird.color }).eq('user_id', userId)),
    saveIncome: (userId, income) => quiet(db.from('members').update({ income }).eq('user_id', userId)),
    saveProfile: (userId, p) => quiet(db.from('profiles').update({
      ...(p.fullName !== undefined && { full_name: p.fullName }), ...(p.phone !== undefined && { phone: p.phone }),
      ...(p.birthDate !== undefined && { birth_date: p.birthDate }), ...(p.paydays !== undefined && { payday: p.paydays[0] ?? null, second_payday: p.paydays[1] ?? null }),
    }).eq('user_id', userId)),
    acceptPrivacy: (version) => quiet(db.rpc('accept_privacy', { p_version: version })),
    savePlan: (nestId, plan) => changeOne(db.from('nests').update({ home_amount: plan.homeAmount, saving_amount: plan.savingAmount, split_mode: plan.splitMode, split_percent: plan.splitPercent }).eq('id', nestId).select('id')),
    async createInvite() {
      const reply = await settle(db.rpc('create_invite').single().overrideTypes<{ code: string; expires_at: string }, { merge: false }>());
      if (!reply.ok) return reply;
      return reply.value ? ok({ code: reply.value.code, expiresAt: reply.value.expires_at }) : fail('unexpected');
    },
    async join(code) {
      const tried = await quiet(db.rpc('join_nest', { p_code: code }));
      if (!tried.ok) return tried;
      const reply = await settle<unknown>(db.rpc('join_result', {}, { get: true }));
      if (!reply.ok) return reply;
      return reply.value === 'joined' ? done : fail(JOIN_ERRORS[String(reply.value)] ?? 'unexpected');
    },
    leave: () => quiet(db.rpc('leave_nest')),
    deleteAccount: () => quiet(db.rpc('delete_account')),
  };
}
