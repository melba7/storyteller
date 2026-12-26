// LOFI-FORK: the words by which an ad's name is found (see adNames.ts, FORK.md).

const set = (words: string) => new Set(words.split(/\s+/).filter(Boolean))

/** What stands between "sponsored by" and the name: "our good friends at", "the makers of". */
export const FILLERS = set(`
  our the a an all new today this week month episode show podcast season series hour is are for of on
  in part by as always first next second third good great lovely wonderful folks people friends team
  at over from sponsor sponsors partner partners longtime makers presenting
`)

/**
 * No part of a name, with a capital either: these begin a sentence whose full stop the transcript
 * left out, or are always written with one.
 */
export const COMMON = set(`
  a about after again all also always an and any anyone are as at back be because been before being
  both but by call can check come could day did do does dont download each even every everyone find
  first follow for from get give go had has have he head her here him his how i if im imagine in is
  it its ive join just keep know learn let like listen look made make many maybe me more most my need
  never new no not now of off offer ok okay on once one only or order other our out over please ready
  really right save say see she shop sign since so some start still stop subscribe such support take
  terms text than thank thanks that the their them then there these they thing this those through to
  today tomorrow tonight too try until up us use very visit want was we well were what whatever when
  where wherever whether which while who whose why will with without would yes yesterday yet you your
  youre youve
  monday tuesday wednesday thursday friday saturday sunday january february march april june july
  august september october november december
  mr mrs ms dr
`)

/** Names whose second word is one of those. */
export const WHOLE = set("capitalone deleteme")

/** Said often and always with a capital, but nobody pays for them. */
export const NOBODY = set(`
  america american americans english europe european unitedstates newyork newyorkcity losangeles
  sanfrancisco london paris berlin rome tokyo chicago california texas florida canada china germany
  france russia washington internet ai ceo tv usa uk god christmas thanksgiving blackfriday
  cybermonday fdic podcast podcasts applepodcasts applepodcast appstore googleplay
`)

/** What stands before a spoken address: "go to …", "that's …", "check out …". */
export const BEFORE_ADDRESS = set(`
  a address and at by check com dot find for from go head in is it now of on online or our out over
  site slash that the to today us via visit website with www you your
`)

/** Where shows are heard, paid for or talked about. A cue can still name one of them. */
export const HEARD_AT = set(`
  bluesky discord facebook gmail google instagram linktr linktree patreon podcasts reddit spotify
  substack threads tiktok twitter youtube
`)

/** What an address has before the name: "getquip.com", "drinkag1.com". */
export const ADDRESS_STARTS =
  /^(?:try|get|go|use|join|shop|drink|eat|wear|buy|visit|my|the)(?=[a-z0-9]{3})/

const ENDINGS = "com|org|net|ai|io|co|app|fm|tv|uk|shop|store|health|dev|tech"

/** "squarespace.com", "www.larkspur.co.uk/kitchen": the first group ends with the name. */
export const WRITTEN = new RegExp(
  `^(?:https?://)?((?:[\\w-]+\\.)*[\\w-]+?)(?:\\.co)?\\.(?:${ENDINGS})(?:/.*)?$`,
  "i",
)

/** The word after a spoken "dot". */
export const SPOKEN_ENDING = new RegExp(`^(?:${ENDINGS})$`)

/** After these words stands who pays. */
export const CUES: readonly RegExp[] = [
  /\bbrought to you(?: \w+){0,3}? by\b/g,
  // The ad begins in the middle of that sentence.
  /^(?:to )?you by\b/g,
  /\b(?:sponsored|presented|supported)(?: in part)? by\b/g,
  /\bsupport(?: \w+){0,12}? comes? from\b/g,
  /\bmessage(?: \w+){0,3}? comes? from\b/g,
  /\b(?:our|today|week|month|episode|show|first|next|second|third) sponsors?\b/g,
  /\bsponsors? (?:is|are)\b/g,
  /\ba (?:quick |short )?(?:word|message) from\b/g,
  /\ban ad(?:vertisement)? (?:by|from|for)\b/g,
  /\bfriends (?:over )?at\b/g,
]

/** After these it can be anybody, so the name must be said again, or somebody sponsors. */
export const WEAK_CUES: readonly RegExp[] = [
  /\b(?:thanks|thank you)(?: \w+){0,2}? to\b/g,
  /\bpartner(?:ed|ing|s)?(?: up)? with\b/g,
]
