// LOFI-FORK: who the ads of an episode are for (see FORK.md). All of these words are made up.
import { describe, expect, it } from "vitest"

import { adNames, namesInAd } from "./adNames"

/** What a row would say, "" when nothing is sure. */
const name = (words: string, own: string[] = []) => namesInAd(words, own)

describe("a name after the words that name a sponsor", () => {
  it.each([
    [
      "This episode is brought to you by Claude. You know that feeling when a problem won't let go?",
      "Claude",
    ],
    ["Support for Night Kitchen comes from Sleep Number.", "Sleep Number"],
    [
      "Support for this podcast and the following message come from Harbor Bank, member F D I C.",
      "Harbor Bank",
    ],
    ["today's show is sponsored by Larkspur, the notebook that", "Larkspur"],
    ["Our sponsor today is Mint Mobile. I used to pay a lot.", "Mint Mobile"],
    ["Our sponsor is the Copper Kettle, and I love it", "Copper Kettle"],
    ["Night Kitchen's sponsor is Harbor Bank.", "Harbor Bank"],
    ["This season is presented by Alder & Finch.", "Alder & Finch"],
    ["And now a word from our sponsor, Bramblewood.", "Bramblewood"],
    [
      "I got this from our friends at Tidepool Coffee, who roast",
      "Tidepool Coffee",
    ],
    ["Thanks to Rowanberry for sponsoring this week's show.", "Rowanberry"],
    [
      "We've partnered with Oakline to give you a free month. Oakline has",
      "Oakline",
    ],
    ["this podcast is brought to you by the good folks at eTorch.", "eTorch"],
    ["Brought to you by 7 Lanterns, the tea shop", "7 Lanterns"],
    [
      "Sponsored by the all new Tern Electric. See your dealer.",
      "Tern Electric",
    ],
    ["This show is brought to you by Marlow's. Marlow's has it.", "Marlow's"],
    ["brought to you by Marlow's Garden Tools, for", "Marlow's Garden Tools"],
    ["Presented by Marlow's own", "Marlow"],
    // A plain word with a capital belongs to the name.
    ["Support for this show comes from Capital One, offering", "Capital One"],
    ["This podcast is supported by The New York Times.", "New York Times"],
    ["Our sponsor this week is New Lantern. It works.", "New Lantern"],
    ["brought to you by Our Place. Cook in it.", "Our Place"],
    ["sponsored by Great Wolf Lodge and it is fun", "Great Wolf Lodge"],
    ["brought to you by the new season of the Lantern, only on", "Lantern"],
  ])("%s", (words, expected) => {
    expect(name(words)).toBe(expected)
  })

  it("is found when the sentence begins before the ad and is cut in its middle", () => {
    expect(name("to you by Claude. The one that helps you think")).toBe(
      "Claude",
    )
    expect(name("brought to you by Claude and it is the first thing")).toBe(
      "Claude",
    )
  })

  it("ends where the next sentence begins, also when its full stop is missing", () => {
    expect(name("is brought to you by Larkspur Go to Larkspur dot com")).toBe(
      "Larkspur",
    )
    expect(name("sponsored by Sleep Number. Sleep better tonight.")).toBe(
      "Sleep Number",
    )
  })

  it("has no more than three words", () => {
    expect(
      name(
        "Brought to you by Green Valley Farm Market Direct. At Green Valley you pick, and Green Valley brings.",
      ),
    ).toBe("Green Valley")
    expect(name("Brought to you by Green Valley Farm Market.")).toBe("")
  })

  it("takes the first of two sponsors in one sentence", () => {
    expect(name("Sponsored by Oakline and Harbor Bank. We thank them.")).toBe(
      "Oakline",
    )
  })

  it("keeps two that belong together as one", () => {
    expect(name("Sponsored by Salt and Pine. Salt and Pine makes soap.")).toBe(
      "Salt and Pine",
    )
  })
})

describe("a name from an address", () => {
  it.each([
    ["Start your free trial, just go to claude.ai today", "Claude"],
    ["Visit Larkspur.com/kitchen for ten percent off.", "Larkspur"],
    [
      "I talk to someone every week. That's better help dot com slash kitchen.",
      "Better Help",
    ],
    [
      "With BetterHelp you can. That is better help dot com slash night, betterhelp.com",
      "BetterHelp",
    ],
    ["Try it at drinkag1.com/night. I take AG1 every morning.", "AG1"],
    ["Go to www.sleepnumber.com. Only at Sleep Number stores.", "Sleep Number"],
  ])("%s", (words, expected) => {
    expect(name(words)).toBe(expected)
  })

  it("writes a name that the transcript has in small letters with a capital", () => {
    expect(
      name("brought to you by squarespace, go to squarespace dot com slash go"),
    ).toBe("Squarespace")
  })

  it("is not taken from a page where a show is heard or paid for, or from an e-mail", () => {
    expect(
      name("Follow us on youtube.com, or at patreon.com/nightkitchen"),
    ).toBe("")
    expect(name("Write to hello@lanterns.com and tell us")).toBe("")
  })
})

describe("a name in capitals that is said again and again", () => {
  it("is taken from the third time on", () => {
    const twice =
      "When the baby wakes up, Larkspur is there. With Larkspur you sleep."
    expect(name(twice)).toBe("")
    expect(name(`${twice} Nothing else is like Larkspur.`)).toBe("Larkspur")
  })

  it("is no word that has a capital only because a sentence begins", () => {
    expect(
      name("Imagine a bed. Imagine a quiet room. Imagine no noise at all."),
    ).toBe("")
    expect(
      name("You can. You will. And You know it, America, America, America"),
    ).toBe("")
  })

  it("is nothing when two are said as often", () => {
    expect(
      name(
        "I told Anna, then Anna told Peter, and Peter told Anna, so Peter came.",
      ),
    ).toBe("")
  })
})

describe("somebody who is thanked beside an ad", () => {
  it("is not its advertiser", () => {
    expect(
      name(
        "And thanks again to David Attwood for coming on. We'll be right back. This episode is sponsored by Squarespace.",
      ),
    ).toBe("Squarespace")
  })
})

describe("nothing sure", () => {
  it.each([
    "This episode is brought to you by listeners like you.",
    "Support for this show comes from our members. Thank you.",
    "We'll be right back after a short break.",
    "Thanks to you we made it to a hundred episodes.",
    "Special thanks to Anna Reyes and Peter Olsen.",
    "brought to you by",
    "",
  ])("%s", (words) => {
    expect(name(words)).toBe("")
  })

  it("is the show itself, its hosts or their network", () => {
    const own = ["The Night Kitchen", "Tallgrass Media"]
    expect(name("This is brought to you by Night Kitchen Plus.", own)).toBe("")
    expect(name("Night Kitchen is presented by Tallgrass Media.", own)).toBe("")
    expect(
      name(
        "This message comes from Tallgrass sponsor Harbor Bank. Support comes from Tallgrass sponsor Harbor Bank.",
        own,
      ),
    ).toBe("Harbor Bank")
    expect(
      name("Join us at nightkitchen.com. That's nightkitchen.com", own),
    ).toBe("")
  })
})

describe("a break with several ads", () => {
  it("has up to three names, in their order", () => {
    const claude = "This episode is brought to you by Claude. Try claude.ai."
    const site = "Your next idea needs Squarespace. Go to squarespace.com."
    const phone = "Support for the show comes from Mint Mobile."
    const bed = "Our sponsor today is Sleep Number."
    expect(name(`${claude} ${site}`)).toBe("Claude, Squarespace")
    expect(name([claude, site, phone, bed].join(" "))).toBe(
      "Claude, Squarespace, Mint Mobile",
    )
  })

  it("says each once", () => {
    expect(
      name(
        "Brought to you by Mint Mobile. Mint Mobile is easy. Our sponsor is Mint Mobile, mint mobile dot com slash go.",
      ),
    ).toBe("Mint Mobile")
  })
})

describe("the ads of an episode", () => {
  const line = (start: number, text: string) => ({
    start,
    end: start + 5,
    text,
  })
  const lines = [
    line(0, "Welcome back to the kitchen."),
    line(60, "This episode is brought"),
    line(65, "to you by Claude."),
    line(70, "Now, back to Larkspur, Larkspur and Larkspur."),
    line(200, "A quiet minute for tea."),
  ]
  const ad = {
    kind: "ad" as const,
    confidence: "unsure" as const,
    advertiser: "",
    start: 60,
    end: 70,
  }

  it("get the name from their own words only, across the lines", () => {
    expect(adNames([ad], lines, [])).toEqual(new Map([[60, "Claude"]]))
  })

  it("leave out what has a name already, what is not listed as an ad and what says none", () => {
    expect(
      adNames(
        [
          { ...ad, advertiser: "Anthropic" },
          { ...ad, kind: "ownPlug" },
          { ...ad, confidence: "guess" },
          { ...ad, start: 199, end: 206 },
        ],
        lines,
        [],
      ),
    ).toEqual(new Map())
  })
})
