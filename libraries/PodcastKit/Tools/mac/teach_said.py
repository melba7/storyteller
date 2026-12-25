"""What was said in the episodes heard before, as numbers about each line, for the ad reader's teaching.

An ad is said word for word in many episodes, and what a show talks about hardly ever is. The phone
remembers the passages of the episodes it wrote down in the last weeks and tells the ad reader how the
words of every line stand in them (`SaidBefore.swift`). This counts by the same rules on the Mac's
episodes: change one side only together with the other.

It needs numpy and nothing else."""
import re

import numpy as np

FACTS = 10
IN_A_ROW = 7       # so many words in a row have to be the same
HOLE = 3           # up to so many other words between two such passages count too
REPLAY = 500       # more words than this in one go: an earlier piece of a show that is played again
TWIN = 0.7         # more than this share of the same passages: the same episode again, by another feed
LONG = 1000        # with fewer passages than this only when no other episode has as many of them: the start of
                   # a stream can be all ads, and those are in several episodes
DAYS = 30          # how long an episode is remembered
SHARES = (1.0, 0.5, 0.125)  # of the Mac's episodes that phones heard, for a lesson

SEED = 1469598103934665603
FACTOR = 1099511628211
WORD = re.compile("[a-z0-9]+")


def words_of(text, known):
    """A number for each word: the letters and figures that stand together, in small letters. An
    apostrophe counts for nothing. `known` keeps the numbers of the words met before."""
    result = []
    for word in WORD.findall(text.lower().replace("'", "").replace("\u2019", "")):
        number = known.get(word)
        if number is None:
            number = SEED
            for sign in word.encode("ascii"):
                number = ((number ^ sign) * FACTOR) & 0xFFFFFFFFFFFFFFFF
            known[word] = number
        result.append(number)
    return result


class Said:
    """An episode's words: the line of each, and a number for every `IN_A_ROW` words that follow
    each other. `at` is when the episode came out."""

    def __init__(self, texts, show, at, known):
        numbers, self.line_of = [], []
        for line, text in enumerate(texts):
            mine = words_of(text, known)
            numbers += mine
            self.line_of += [line] * len(mine)
        self.line_of = np.array(self.line_of, np.int64)
        self.lines, self.show, self.at = len(texts), show, at
        numbers = np.array(numbers, np.uint64)
        count = max(0, len(numbers) - IN_A_ROW + 1)
        self.passages = np.full(count, SEED, np.uint64)
        with np.errstate(over="ignore"):
            for k in range(IN_A_ROW):
                self.passages = (self.passages ^ numbers[k:k + count]) * np.uint64(FACTOR)


class Memory:
    """The passages of many episodes, to ask in which of them an episode's passages are."""

    def __init__(self, episodes):
        episodes = list(episodes)
        numbers = np.concatenate([one.passages for one in episodes] or [np.zeros(0, np.uint64)])
        owners = np.repeat(np.arange(len(episodes)), [len(one.passages) for one in episodes])
        order = np.lexsort((owners, numbers))
        numbers, owners = numbers[order], owners[order]
        new = np.r_[True, (numbers[1:] != numbers[:-1]) | (owners[1:] != owners[:-1])][:len(numbers)]
        self.numbers, self.owners = numbers[new], owners[new]
        self.show = np.array([one.show for one in episodes], object)
        self.at = np.array([one.at for one in episodes], float)

    def facts(self, one, known=None):
        """The numbers about each line of `one`, from the other episodes of the `DAYS` before it.
        `known` leaves out some of them: a phone hears less than the Mac."""
        heard = (self.at < one.at) & (self.at >= one.at - DAYS * 86400)
        if known is not None:
            heard &= known
        first = np.searchsorted(self.numbers, one.passages, "left")
        last = np.searchsorted(self.numbers, one.passages, "right")
        places = {}
        for at in np.nonzero(last > first)[0]:
            for owner in self.owners[first[at]:last[at]]:
                if heard[owner]:
                    places.setdefault(owner, []).append(at)
        alike = [owner for owner, common in places.items() if len(common) > TWIN * len(one.passages)]
        if len(one.passages) >= LONG or len(alike) == 1:
            for owner in alike:
                heard[owner] = False
                del places[owner]
        return facts(one, [(self.show[owner], common) for owner, common in sorted(places.items())],
                     int((heard & (self.show == one.show)).sum()), int(heard.sum()))


def tell(episodes, seed=1):
    """Gives every episode, whose `words` are a `Said`, a table of these numbers for each of the `SHARES`:
    what a phone knows that heard all the others, and phones that heard only some of them."""
    memory = Memory([one.words for one in episodes])
    drawn = np.random.default_rng(seed).random(len(episodes))
    for one in episodes:
        one.said = [memory.facts(one.words, drawn < share) for share in SHARES]


def stretches(said):
    """Where the words that are `said` begin and end, with the short holes between them filled."""
    turns = np.diff(np.r_[0, said.astype(np.int8), 0])
    begins, ends = np.nonzero(turns == 1)[0], np.nonzero(turns == -1)[0]
    apart = begins[1:] - ends[:-1] > HOLE
    return list(zip(begins[np.r_[True, apart][:len(begins)]], ends[np.r_[apart, True][:len(ends)]]))


def facts(one, common, of_show, in_all):
    """`common` is a pair for each remembered episode that has some of the passages: its show, and
    where in `one` those passages begin."""
    count = len(one.line_of)
    same, other, says = np.zeros(count, np.int64), np.zeros(count, np.int64), {}
    result = np.zeros((one.lines, FACTS), np.float32)
    begun, ended = np.zeros(one.lines), np.zeros(one.lines)
    for show, starts in common:
        steps = np.zeros(count + 1, np.int64)
        np.add.at(steps, np.array(starts), 1)
        np.add.at(steps, np.array(starts) + IN_A_ROW, -1)
        for a, b in stretches(np.cumsum(steps)[:count] > 0):
            if b - a > REPLAY:
                continue
            (same if show == one.show else other)[a:b] += 1
            if show != one.show:
                says.setdefault(show, np.zeros(count, bool))[a:b] = True
            begun[one.line_of[a]] += 1
            ended[one.line_of[b - 1]] += 1
    words = np.maximum(np.bincount(one.line_of, minlength=one.lines), 1)

    def mean(numbers):
        return np.bincount(one.line_of, weights=numbers, minlength=one.lines) / words

    said = np.zeros(count, bool)
    for a, b in stretches(same + other > 0):
        said[a:b] = True
        lines = one.line_of[a:b]
        result[lines, 3] = np.maximum(result[lines, 3], np.log1p(b - a) / 6)
    result[:, 0] = mean(said)
    result[:, 1] = mean(np.log1p(same)) / 3
    result[:, 2] = mean(np.log1p(other)) / 3
    if of_show >= 2:
        result[:, 4] = mean(same) / of_show
    result[:, 5] = np.log1p(begun) / 3
    result[:, 6] = np.log1p(ended) / 3
    result[:, 7] = np.log1p(of_show) / 4
    result[:, 8] = np.log1p(in_all) / 7
    result[:, 9] = mean(np.log1p(sum(says.values(), np.zeros(count)))) / 3
    return result
