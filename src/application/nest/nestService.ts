import { cleanPhone, cleanText } from '../../domain/account/credentials';
import { PRIVACY_VERSION, checkConsent } from '../../domain/account/privacy';
import { today } from '../../domain/calendar/dates';
import { clampMoney } from '../../domain/money/money';
import { isValidPlan, type MonthPlan } from '../../domain/money/split';
import { checkBird, checkInvite, checkPlan, checkProfile, cleanInvite, cleanPaydays, isBirdColor, type Bird, type Nest, type ProfileForm } from '../../domain/nest/nest';
import { done, fail, verdict, type Result } from '../../domain/shared/result';
import type { AttemptGuard } from '../account/attemptGuard';
import type { Clock, NestGateway } from '../ports';

type Dependencies = { nests: NestGateway; guard: AttemptGuard; clock: Clock };

const firstFailure = (results: Result[]): Result => results.find((r) => !r.ok) ?? done;

export function createNestService({ nests, guard, clock }: Dependencies) {
  const saveBird = async (userId: string, bird: Bird): Promise<Result> => {
    const valid = verdict(checkBird(bird.name));
    if (!valid.ok) return valid;
    return isBirdColor(bird.color) ? nests.saveBird(userId, { name: cleanText(bird.name, 24), color: bird.color }) : fail('unexpected');
  };

  return {
    load: nests.load.bind(nests),
    saveBird,
    saveContact: (userId: string, { fullName, phone, birthDate }: { fullName: string; phone: string; birthDate: string }) =>
      nests.saveProfile(userId, { fullName, phone: phone || null, birthDate }),
    async acceptPrivacy(accepted: boolean): Promise<Result> {
      const valid = verdict(checkConsent(accepted));
      return valid.ok ? nests.acceptPrivacy(PRIVACY_VERSION) : valid;
    },
    async saveProfile(userId: string, form: ProfileForm): Promise<Result> {
      const valid = verdict(checkProfile(form, today(clock.now())));
      if (!valid.ok) return valid;
      const fullName = cleanText(form.fullName, 60), phone = cleanPhone(form.phone), income = clampMoney(form.income);
      const bird = await saveBird(userId, { name: form.birdName || fullName, color: form.birdColor });
      if (!bird.ok) return bird;
      return firstFailure(await Promise.all([
        nests.saveIncome(userId, income),
        nests.saveProfile(userId, { fullName, phone: phone || null, birthDate: form.birthDate || null, paydays: cleanPaydays(form.paydays) }),
      ]));
    },
    async savePlan(nest: Nest, plan: MonthPlan): Promise<Result> {
      const checked = isValidPlan(plan) ? verdict(checkPlan(plan, nest)) : fail('plan_invalid');
      return checked.ok ? nests.savePlan(nest.id, plan) : checked;
    },
    createInvite: () => nests.createInvite(),
    async join(code: string): Promise<Result> {
      const clean = cleanInvite(code), valid = verdict(checkInvite(clean));
      if (!valid.ok) return valid;
      const allowed = await guard.check('join_nest');
      if (!allowed.ok) return fail('invite_locked', allowed.retryAt);
      const joined = await nests.join(clean);
      if (joined.ok) await guard.passed('join_nest');
      else if (joined.code === 'invite_invalid') await guard.failed('join_nest');
      return joined;
    },
    leave: () => nests.leave(),
    deleteAccount: () => nests.deleteAccount(),
  };
}

export type NestService = ReturnType<typeof createNestService>;
