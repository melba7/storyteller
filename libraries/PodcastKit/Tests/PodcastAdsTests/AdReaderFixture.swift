import Foundation

/// A tiny ad reader with random numbers (2 layers, 8 numbers a piece), as the Mac writes one, and
/// what the Mac's Python says for a few made-up lines. Nothing private is in it.
enum AdReaderFixture {
  static let show = "The River Show"
  static let duration = 150.0

  static let lines: [(start: Double, text: String)] = [
    (0.0, "Welcome to the show."),
    (6.0, "Today we talk about rivers."),
    (12.5, "The show is brought to you by Example Mattress."),
    (19.0, "Go to example.com/show, code SHOW for 20 percent off."),
    (26.0, "And we’re back."),
    (28.5, "Rivers, rivers and a river…"),
    (40.0, "Café talk about the rivers"),
    (41.0, "you?"),
    (60.0, "The river is a river."),
    (130.5, "The show is off."),
    (140.0, "Go go go"),
  ]

  /// The word pieces of each line.
  static let pieces: [[Int32]] = [
    [1, 9, 5, 6, 32],
    [24, 20, 25, 26, 27, 28, 32],
    [5, 6, 7, 8, 9, 10, 11, 12, 13, 32],
    [14, 9, 12, 32, 36, 34, 6, 33, 15, 6, 16, 37, 17, 18, 32],
    [19, 20, 1, 22, 23, 32],
    [27, 28, 33, 27, 28, 19, 30, 27, 1],
    [1, 25, 26, 5, 27, 28],
    [10, 35],
    [5, 27, 7, 30, 27, 32],
    [5, 6, 7, 18, 32],
    [14, 14, 14],
  ]

  static let scores: [[Float]] = [
    [0.3725, -0.0497, 0.0549, 0.4727, -1.1781, 1.0249, 1.7327],
    [0.1937, -1.2452, -1.8421, -2.2724, -3.3752, -1.1400, 1.1367],
    [1.1078, -1.4721, 0.7614, 1.5435, 0.8987, -1.6601, 2.0580],
    [1.6547, 1.3387, -1.9455, -2.5444, 0.2992, -0.4195, 1.4631],
    [-0.8730, -1.1558, 0.0067, 1.8089, -0.2133, 2.4638, 0.6117],
    [3.3045, -0.6646, -1.0542, -2.9087, -2.2795, -0.7919, 2.0522],
    [0.9777, -1.6590, -1.7321, -0.7921, -2.1121, -1.4965, 1.8394],
    [0.1445, 0.2508, 0.5904, -0.3571, 0.4112, -0.1710, 0.3520],
    [0.8597, -1.2502, 0.6071, 1.1680, -0.4315, -0.1743, 0.8159],
    [0.8614, -0.4794, 2.2226, 1.6381, 1.0039, -0.9692, 0.9328],
    [-1.6333, 1.7975, 0.2258, -1.6994, -0.4529, -1.6057, 0.1971],
  ]

  static var data: Data { Data(base64Encoded: file)! }

  private static let file = """
    QURORVQgMQp6DwAAeyJoZWFkcyI6MiwiaGlkZGVuIjo4LCJpbm5lciI6MTIsImxheWVycyI6MiwibGluZSI6OCwib3duIjo0LCJyb3dzIjo2NCwic2hh
    cmUiOjAuNiwic29ydCI6InBpZWNlcyIsInNwYW5zIjp7ImJpYXMiOjAuNSwiZWRnZSI6MS4wLCJlbnRlciI6My4wLCJsZWF2ZSI6Mi4wLCJzdXJlIjow
    Ljg1fSwic3RlcHMiOlsxLDJdLCJ0YWJsZXMiOlt7ImF0IjowLCJjb2x1bW5zIjoxNzgsImtpbmQiOiJ0ZXh0IiwibmFtZSI6Imxpc3QiLCJyb3dzIjox
    fSx7ImF0IjoxNzgsImNvbHVtbnMiOjYsImtpbmQiOiJpOCIsIm5hbWUiOiJwaWVjZXMiLCJyb3dzIjozOX0seyJhdCI6NTY4LCJjb2x1bW5zIjo2LCJr
    aW5kIjoiZjE2IiwibmFtZSI6InBsYWNlIiwicm93cyI6NDB9LHsiYXQiOjEwNDgsImNvbHVtbnMiOjYsImtpbmQiOiJmMTYiLCJuYW1lIjoiZmlyc3Qu
    Z2FpbiIsInJvd3MiOjF9LHsiYXQiOjEwNjAsImNvbHVtbnMiOjYsImtpbmQiOiJmMTYiLCJuYW1lIjoiZmlyc3Quc2hpZnQiLCJyb3dzIjoxfSx7ImF0
    IjoxMDcyLCJjb2x1bW5zIjo4LCJraW5kIjoiaTgiLCJuYW1lIjoidXAiLCJyb3dzIjo2fSx7ImF0IjoxMTQ0LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2
    IiwibmFtZSI6InVwLmFkZCIsInJvd3MiOjF9LHsiYXQiOjExNjAsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiIwLnEiLCJyb3dzIjo4fSx7
    ImF0IjoxMjU2LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAucS5hZGQiLCJyb3dzIjoxfSx7ImF0IjoxMjcyLCJjb2x1bW5zIjo4LCJr
    aW5kIjoiaTgiLCJuYW1lIjoiMC5rIiwicm93cyI6OH0seyJhdCI6MTM2OCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIwLmsuYWRkIiwi
    cm93cyI6MX0seyJhdCI6MTM4NCwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6IjAudiIsInJvd3MiOjh9LHsiYXQiOjE0ODAsImNvbHVtbnMi
    OjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMC52LmFkZCIsInJvd3MiOjF9LHsiYXQiOjE0OTYsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiIw
    Lm8iLCJyb3dzIjo4fSx7ImF0IjoxNTkyLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAuby5hZGQiLCJyb3dzIjoxfSx7ImF0IjoxNjA4
    LCJjb2x1bW5zIjoxMiwia2luZCI6Imk4IiwibmFtZSI6IjAuZjEiLCJyb3dzIjo4fSx7ImF0IjoxNzM2LCJjb2x1bW5zIjoxMiwia2luZCI6ImYxNiIs
    Im5hbWUiOiIwLmYxLmFkZCIsInJvd3MiOjF9LHsiYXQiOjE3NjAsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiIwLmYyIiwicm93cyI6MTJ9
    LHsiYXQiOjE5MDQsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMC5mMi5hZGQiLCJyb3dzIjoxfSx7ImF0IjoxOTIwLCJjb2x1bW5zIjo4
    LCJraW5kIjoiZjE2IiwibmFtZSI6IjAubjEuZ2FpbiIsInJvd3MiOjF9LHsiYXQiOjE5MzYsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoi
    MC5uMS5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjE5NTIsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMC5uMi5nYWluIiwicm93cyI6MX0s
    eyJhdCI6MTk2OCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIwLm4yLnNoaWZ0Iiwicm93cyI6MX0seyJhdCI6MTk4NCwiY29sdW1ucyI6
    OCwia2luZCI6Imk4IiwibmFtZSI6IjEucSIsInJvd3MiOjh9LHsiYXQiOjIwODAsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMS5xLmFk
    ZCIsInJvd3MiOjF9LHsiYXQiOjIwOTYsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiIxLmsiLCJyb3dzIjo4fSx7ImF0IjoyMTkyLCJjb2x1
    bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjEuay5hZGQiLCJyb3dzIjoxfSx7ImF0IjoyMjA4LCJjb2x1bW5zIjo4LCJraW5kIjoiaTgiLCJuYW1l
    IjoiMS52Iiwicm93cyI6OH0seyJhdCI6MjMwNCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIxLnYuYWRkIiwicm93cyI6MX0seyJhdCI6
    MjMyMCwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6IjEubyIsInJvd3MiOjh9LHsiYXQiOjI0MTYsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYi
    LCJuYW1lIjoiMS5vLmFkZCIsInJvd3MiOjF9LHsiYXQiOjI0MzIsImNvbHVtbnMiOjEyLCJraW5kIjoiaTgiLCJuYW1lIjoiMS5mMSIsInJvd3MiOjh9
    LHsiYXQiOjI1NjAsImNvbHVtbnMiOjEyLCJraW5kIjoiZjE2IiwibmFtZSI6IjEuZjEuYWRkIiwicm93cyI6MX0seyJhdCI6MjU4NCwiY29sdW1ucyI6
    OCwia2luZCI6Imk4IiwibmFtZSI6IjEuZjIiLCJyb3dzIjoxMn0seyJhdCI6MjcyOCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIxLmYy
    LmFkZCIsInJvd3MiOjF9LHsiYXQiOjI3NDQsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMS5uMS5nYWluIiwicm93cyI6MX0seyJhdCI6
    Mjc2MCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIxLm4xLnNoaWZ0Iiwicm93cyI6MX0seyJhdCI6Mjc3NiwiY29sdW1ucyI6OCwia2lu
    ZCI6ImYxNiIsIm5hbWUiOiIxLm4yLmdhaW4iLCJyb3dzIjoxfSx7ImF0IjoyNzkyLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjEubjIu
    c2hpZnQiLCJyb3dzIjoxfSx7ImF0IjoyODA4LCJjb2x1bW5zIjo0LCJraW5kIjoiaTgiLCJuYW1lIjoib3duIiwicm93cyI6NjR9LHsiYXQiOjMzMjAs
    ImNvbHVtbnMiOjcsImtpbmQiOiJmMTYiLCJuYW1lIjoic2F5cyIsInJvd3MiOjY0fSx7ImF0Ijo0MjE2LCJjb2x1bW5zIjo4LCJraW5kIjoiaTgiLCJu
    YW1lIjoibGlmdCIsInJvd3MiOjMzfSx7ImF0Ijo0NjEyLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6ImxpZnQuYWRkIiwicm93cyI6MX0s
    eyJhdCI6NDYyOCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5nYWluIiwicm93cyI6MX0seyJhdCI6NDY0NCwiY29sdW1ucyI6
    OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjQ2NjAsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUi
    OiJzdGVwMC5uZWFyIiwicm93cyI6MjR9LHsiYXQiOjQ5NDgsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDAubmVhci5hZGQiLCJy
    b3dzIjoxfSx7ImF0Ijo0OTY0LCJjb2x1bW5zIjo4LCJraW5kIjoiaTgiLCJuYW1lIjoic3RlcDAubWl4Iiwicm93cyI6OH0seyJhdCI6NTA2MCwiY29s
    dW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5taXguYWRkIiwicm93cyI6MX0seyJhdCI6NTA3NiwiY29sdW1ucyI6OCwia2luZCI6ImYx
    NiIsIm5hbWUiOiJzdGVwMS5nYWluIiwicm93cyI6MX0seyJhdCI6NTA5MiwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMS5zaGlm
    dCIsInJvd3MiOjF9LHsiYXQiOjUxMDgsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiJzdGVwMS5uZWFyIiwicm93cyI6MjR9LHsiYXQiOjUz
    OTYsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDEubmVhci5hZGQiLCJyb3dzIjoxfSx7ImF0Ijo1NDEyLCJjb2x1bW5zIjo4LCJr
    aW5kIjoiaTgiLCJuYW1lIjoic3RlcDEubWl4Iiwicm93cyI6OH0seyJhdCI6NTUwOCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVw
    MS5taXguYWRkIiwicm93cyI6MX0seyJhdCI6NTUyNCwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJsYXN0LmdhaW4iLCJyb3dzIjoxfSx7
    ImF0Ijo1NTQwLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6Imxhc3Quc2hpZnQiLCJyb3dzIjoxfSx7ImF0Ijo1NTU2LCJjb2x1bW5zIjo3
    LCJraW5kIjoiaTgiLCJuYW1lIjoib3V0Iiwicm93cyI6OH0seyJhdCI6NTY0NCwiY29sdW1ucyI6Nywia2luZCI6ImYxNiIsIm5hbWUiOiJvdXQuYWRk
    Iiwicm93cyI6MX1dLCJ0cmFpbmVkIjp7fSwidmVyc2lvbiI6MSwid2luZG93Ijo0MCwid29yZCI6Nn1bUEFEXQpbVU5LXQpbQ0xTXQpbU0VQXQpbTUFT
    S10KdGhlCnNob3cKaXMKYnJvdWdodAp0bwp5b3UKYnkKZXhhbXBsZQptYXR0cmVzcwpnbwpjb2RlCmZvcgpwZXJjZW50Cm9mZgphbmQKd2UKJwpyZQpi
    YWNrCnRvZGF5CnRhbGsKYWJvdXQKcml2ZXIKIyNzCiMjZXJzCmEKIyNuCi4KLAovCj8KY29tCjIwCnByb21v5RC3O9vlhTvi4DI7KMnIO/56fzsf4AY7
    4toePOaYqjuONZg7B412O/k0bjvacac7x5jaOxPGkjtQgiU7+ANNO2MUnDsJTtg7D/nTO12ZlTsL3qA7Yd3GOzPQGTsd59g7WlWhO5e5tzsnj7s7KCyj
    O/HNgDvRUwo8WLqxO1U+mjuM+uA7uJrwO4HAfjuyu/k774GXOwiClzswMQY7rNohL7CBOX8zIEwyWn+00g7sgR5fP3kzBX9C6BoUvlGgta5/uLvw44Hr
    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
    """.split(separator: "\n").joined()
}
