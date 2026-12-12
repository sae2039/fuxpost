/** @file userError.ts — An error whose message the app shows in the user's language (key + values); its message is the German text. */
import { translate, type MessageKey, type MessageVars } from '../i18n/translate';

/** Error meant for the person using the app. */
export class UserError extends Error {
  /**
   * @param key Message key. @param vars Values for the placeholders.
   */
  constructor(public readonly key: MessageKey, public readonly vars?: MessageVars) {
    super(translate('de', key, vars));
    this.name = 'UserError';
  }
}
