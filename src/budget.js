// These rules restrict candidate routes. No wording ever approves a transfer or a fee.
import {clean,unquoted} from './intent.js';

// An infinitive or positive permission (such as "harcanmasına izin
// veriyorum") is not a ban. An explicit refusal may follow either form.
const spendingBan=/\b(?:kurus|lira|cent|penny|kredi|para|ucret|odeme|ucretli|parali|odemeli)(?: \w+){0,4} (?:olmasin|istem(?:iyo|em|ez|eyiz)\w*|(?:izin|onay) (?:verm(?:iyo|em|ez|eyiz)\w*|yok)|(?:kullanma|yapma|harcama|kullanilma|harcanma|verme|kesilme)(?:dan|den|yin(?:iz)?|y[ae]lim|sin(?:iz)?|yacak\w*|yecek\w*|m[ae]li\w*|z\w*)?|yok|yasak\w*)\b/;
const ban=/\b(?:butce\w* (?:yok|sifir|0)|sifir (?:butce|maliyet|kredi)|0 (?:tl|usd|kredi|credits?)|(?:budget|butce\w*)\s*(?::|=)?\s*[$€₺£]?\s*0(?![.,]\d)|free tier only|no (?:fees?|paid|charges?|cost|spending|budget|credits?)|without (?:paying|charges?|spending)|(?:do not|don['’]t|never) (?:spend|charge|pay|use (?:any )?(?:paid|credits?))|zero (?:cost|budget)|(?:sadece|yalnizca|sirf|yalniz) (?:ucretsiz\w*|bedava)|(?:free (?:services |tools )?only|only (?:use )?free))\b/;
const mixed=/\b(?:(?:ucretli|parali) (?:ve|veya|ya da|da) (?:ucretsiz|bedava)|(?:ucretsiz|bedava) (?:ve|veya|ya da|de) (?:ucretli|parali)|(?:free (?:and|or) paid|paid (?:and|or) free))\b/g;
export function freeOnly(prompt){
 const text=clean(unquoted(prompt.replace(/^\s*>.*$/gm,' ').replace(/`[^`]*`|«[^»]*»/g,' '))).replace(/\s+/g,' ');
 return spendingBan.test(text)||ban.test(text)||/\b(?:ucretsiz\w*|bedava|free (?:tools?|services?))\b/.test(text.replace(mixed,' '));
}
