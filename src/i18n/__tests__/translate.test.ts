/** @file translate.test.ts — Tests the language list, device-language detection and the translate function. */
import { detectDeviceLanguage, isRtl, LANGUAGES, resolveLanguage } from '../languages';
import { registerDictionary, translate } from '../translate';
import { de } from '../de';

describe('languages', () => {
  it('zehn_sprachen_in_fester_reihenfolge', () => {
    expect(LANGUAGES).toEqual(['de', 'en', 'fa', 'ar', 'zh', 'tr', 'ru', 'uk', 'fr', 'es']);
  });
  it('geraetesprache_erkennen', () => {
    expect(detectDeviceLanguage('fa-IR')).toBe('fa');
    expect(detectDeviceLanguage('zh_Hans_CN')).toBe('zh');
    expect(detectDeviceLanguage('pt-BR')).toBe('en');
    expect(detectDeviceLanguage('')).toBe('en');
  });
  it('einstellung_vor_geraet', () => {
    expect(resolveLanguage('ar', 'de-DE')).toBe('ar');
    expect(resolveLanguage(null, 'tr-TR')).toBe('tr');
  });
  it('rtl_nur_persisch_und_arabisch', () => {
    expect(isRtl('fa')).toBe(true);
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('de')).toBe(false);
    expect(isRtl('zh')).toBe(false);
  });
});

describe('translate', () => {
  it('deutscher_text', () => {
    expect(translate('de', 'backup.notConfigured')).toBe(de['backup.notConfigured']);
  });
  it('ersetzt_variablen', () => {
    expect(translate('de', 'scanner.unreachable', { host: '10.0.0.9' })).toContain('10.0.0.9');
    expect(translate('de', 'scanner.unreachable', { host: '10.0.0.9' })).not.toContain('{host}');
  });
  it('fehlender_schluessel_faellt_auf_deutsch', () => {
    registerDictionary('fr', {});
    expect(translate('fr', 'backup.notConfigured')).toBe(de['backup.notConfigured']);
  });
  it('registrierte_sprache_wird_genutzt', () => {
    registerDictionary('es', { 'backup.notConfigured': 'X {a}' });
    expect(translate('es', 'backup.notConfigured', { a: 1 })).toBe('X 1');
  });
});
