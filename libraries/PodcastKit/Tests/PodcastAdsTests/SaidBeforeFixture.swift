/// A made-up episode, made-up ones that were heard before it, and the facts that the Mac's Python
/// (`teach_said.py`) gives about each of its lines. Both sides are tested against it.
enum SaidBeforeFixture {
  static let json = #"""
  {
    "show": "boat",
    "lines": [
      "From the harbour, this is The Morning Boat. I'm Ada Finch, and it's good to have you here.",
      "Today we talk with a baker who bakes his bread on an island with no road and no shop.",
      "Tired of soap that smells of nothing? Try Brightwater soap, made by hand with sea salt and lemon.",
      "Go to brightwater dot example and use the code RIVER for ten percent off your first order.",
      "He'd been up since four, he said, and the café’s oven was still too cold for the first loaves.",
      "Do you ever sleep, I asked him, and he laughed for a long time.",
      "",
      "We'll be right back.",
      "Need new boots before the winter comes? Northfoot boots keep your feet dry in rain, snow and mud all day long.",
      "That's all from the island, thanks for listening to The Morning Boat, see you tomorrow."
    ],
    "episodes": [
      {
        "show": "boat",
        "lines": [
          "From the harbour, this is The Morning Boat. I'm Ada Finch, and it's good to have you here.",
          "The ferry was late again and nobody on the quay was surprised about it at all.",
          "Tired of soap that smells of nothing? Try Brightwater soap, made by hand with sea salt and lemon.",
          "Go to brightwater dot example and use the code RIVER for ten percent off your first order.",
          "That's all from the harbour, thanks for listening to The Morning Boat, see you tomorrow."
        ]
      },
      {
        "show": "boat",
        "lines": [
          "From the harbour, this is The Morning Boat. I'm Ada Finch, and it's good to have you here.",
          "A storm took the roof of the old market hall last night.",
          "We'll be right back."
        ]
      },
      {
        "show": "tea",
        "lines": [
          "Some tea is only picked by night, in the first week of May.",
          "Tired of soap that smells of nothing? Try Brightwater soap, made by hand with sea salt and lemon.",
          "Go to brightwater dot example and use the code TEA for ten percent off your first order."
        ]
      },
      {
        "show": "tea",
        "lines": [
          "Now boil the water, and wait.",
          "Tired of soap that smells of nothing? Try Brightwater soap, made by hand with Dead Sea salt and lemon.",
          "Need new boots before the winter comes? Northfoot boots keep your feet dry in rain, snow and mud all day long."
        ]
      },
      {
        "show": "chess",
        "lines": [
          "White gives up the knight here, which looks like a mistake and is not one.",
          "need new boots before the winter comes Northfoot boots keep your feet dry in rain, snow and mud"
        ]
      },
      {
        "show": "chess",
        "lines": [
          "Nothing in this one was ever said anywhere else, I should think, at least not in these words."
        ]
      }
    ],
    "facts": [
      [1.0000, 0.3662, 0.0000, 0.4907, 1.0000, 0.3662, 0.3662, 0.2747, 0.2780, 0.0000],
      [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.2747, 0.2780, 0.0000],
      [1.0000, 0.2310, 0.3362, 0.5973, 0.5000, 0.4621, 0.2310, 0.2747, 0.2780, 0.2310],
      [1.0000, 0.2310, 0.2310, 0.5973, 0.5000, 0.0000, 0.3662, 0.2747, 0.2780, 0.2310],
      [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.2747, 0.2780, 0.0000],
      [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.2747, 0.2780, 0.0000],
      [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.2747, 0.2780, 0.0000],
      [0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.2747, 0.2780, 0.0000],
      [1.0000, 0.0000, 0.3469, 0.5152, 0.0000, 0.3662, 0.3662, 0.2747, 0.2780, 0.3469],
      [0.6667, 0.1540, 0.0000, 0.3996, 0.3333, 0.2310, 0.2310, 0.2747, 0.2780, 0.0000]
    ]
  }
  """#
}
