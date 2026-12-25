// The words of look.sh's read-aloud book (see README.md). They were written for this file.
import { chance } from "./look-draw.mjs"

export const LAMP = "The Lamp at Gull Point"

export const CHAPTERS =
  "The Light | Ice | The Letter | Forty-One Steps | What Peder Saw | The Woman from the Ridge | A Night Without It | Tins | The Second Mooring Post | Oil and Wicks | Everyone at the Hall | The Map of the Point | Nine Years | Low Water | The Supply Boat | Somebody Answered | The Argument About the Bell | Thaw | What Was Under It | The Keeper Before Her | Four O'Clock | The Lamp, Again".split(
    " | ",
  )

/**
 * How the third chapter begins: a line for each paragraph, with a bar between two sentences. The
 * reader's place is in here, so these pages are read as a whole and hang together.
 */
const LETTER = `
The letter came on foot, over the ridge, in the pocket of a woman nobody knew. | She had walked from the railway, which was two days, and she had done it in town shoes. | Ada gave her the chair by the stove and the last of the good coffee, and asked nothing at all, because people who have walked that far will tell you when they are ready.
“It is for the keeper of the light,” the woman said, and held it out. | “That is a title,” said Ada. “It is not a name.” | “It is what they told me to say.”
The envelope had been opened once and closed again with a different glue. | Inside was a single sheet, folded in three, in a hand that leaned backwards as if it were walking into the wind. | It asked her to put the lamp out for one night.
It named the night, which was Thursday, and the hour, which was four in the morning, when the tide would be lowest and the fishermen would still be asleep. | It did not say why. | It was signed by somebody who had been dead for nine years.
Ada read it twice, first quickly and then as you read a chart, looking for the depth of the water. | Then she folded it along its old creases, put it under the lid of the tea tin, and went up to count the stairs.
There were forty-one. | There had been forty-one that morning, and forty-one on the day she was given the key, by a man who did not look back at the light as he rowed away.
“You will not find it up there,” the woman called from the kitchen. | “I am not looking for anything,” said Ada, which was almost true.
The lamp was burning the way it always burned, low and gold, with a small sound like somebody turning pages. | It had burned for eleven winters in her care, and for sixty before that, and nobody who had kept it had ever been asked to explain why.
She looked out over the ice. | There was nothing on it, and the nothing went a long way. | Only near the slipway, where the tide had lifted the plates and let them down again, somebody had laid a line of small dark stones, each one a hand's width from the next, and all of them pointing at her door.
She had not put them there. | Peder had not put them there either, because Peder was afraid of that slipway and always had been, although he would tell you that it was his knee.
When she came down, the coffee was finished and the woman was asleep in the chair, with her shoes beside her, side by side, as if they were waiting for somebody too.
Ada took the letter out again. | She held it up to the window, the way her mother used to hold up eggs, and this time she saw what she had missed. | There was a second line under the first, pressed into the paper by a pen without ink.
It said: do not answer if they call you by your name.
She read that only once. | Then she lit the small lamp in the kitchen, although it was the middle of the day, and sat down across from the sleeping woman to wait for her to be ready.
`
  .trim()
  .split("\n")
  .map((line) => line.split(" | "))

/** Sentences that the other chapters are put together from, in any order. */
const STOCK = `
The harbour lay so still that the boats seemed to have been painted there.
Nobody said anything about the ice, which was how she knew they had all seen it.
She counted out loud, as her mother had, and never once came to the same number.
There were ninety tins, and then there were eighty-eight.
Old Peder walked out ten paces, stopped, and came back without turning round.
The wind pushed at the glass like a hand that wanted to be let in.
“It has never done this in my time,” he said, “and my time has been long.”
Somebody had left a light on in the hall, and somebody else had gone to turn it off.
At the top of the stairs the brass was warm, although the fire below it had been out since noon.
She wrote it down in pencil, so that she could change her mind.
You could hear the sea talking to itself under the floor of the boathouse.
The children had written their names on the ice with sticks, and by evening the names had moved.
It was the kind of cold that makes a sound.
Marit from the post office brought bread, and news, and stayed until both were finished.
“If the boat were coming, it would have come,” said the harbour master, who had said the same on Tuesday.
Ada thought about the woman's shoes, drying by the stove, one of them already too small.
Far out, where there was nothing on the chart, something answered.
They had argued about the bell for so long that nobody remembered who had wanted it rung.
The goat, who had opinions about most things, had none about this.
He put his cap on the table, which in that house meant that he was going to tell the truth.
In the morning the tracks went out from the slipway and did not come back.
She had been given the light, the oil, eleven spare wicks, and no instructions.
It is hard to be afraid of a place where you know which stair creaks.
The map showed the point as it had been before the storm, with a road that was now under four feet of water.
“You could write back,” said Marit, and then heard what she had said.
By four the sky over the water had gone the colour of slate.
There is a silence that comes when an engine stops, and this was that silence, without the engine.
They stood in the doorway and let the warm air out, which is a thing you only do for good news or for bad.
Someone laughed, and it went across the ice and came back sounding like someone else.
She trimmed the wick by feel, with her eyes on the dark.
`
  .trim()
  .split("\n")

/** The sentences of a chapter, counted from 1, in paragraphs. They are the same in every run. */
export function paragraphs(chapter) {
  const next = chance(`chapter ${chapter}`)
  const made = chapter === 3 ? [...LETTER] : []
  for (let n = 0; n < 16; n += 1) {
    const left = [...STOCK]
    made.push(
      Array.from(
        { length: 2 + Math.floor(next() * 4) },
        () => left.splice(Math.floor(next() * left.length), 1)[0],
      ),
    )
  }
  return made
}
