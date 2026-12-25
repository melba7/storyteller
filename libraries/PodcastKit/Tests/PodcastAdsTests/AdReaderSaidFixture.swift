import Foundation

/// A tiny ad reader like `AdReaderFixture`'s that is also told how the words stand in the episodes
/// heard before, and what the Mac's Python says for the same lines. Nothing private is in it.
enum AdReaderSaidFixture {
  /// The show of the lines, and what was heard before.
  static let show = "river"
  static let before: [(show: String, lines: [String])] = [
    ("river", ["The show is brought to you by Example Mattress.", "Go to example.com/show, code TALK for 20 percent off."]),
    ("river", ["The river is long today, and so is the show."]),
    ("tea", ["Hot tea.", "The show is brought to you by Example Mattress. Go to example.com/show, code SHOW for 20 percent off."]),
  ]

  static let scores: [[Float]] = [
    [-0.1180, 2.1241, -2.0504, -1.6553, 0.3640, -2.4141, 1.6573],
    [1.7614, 0.0021, 0.7577, -2.2853, -0.0893, 0.8124, -0.1669],
    [0.3855, 1.7580, -0.6385, -4.5238, -1.0828, -0.8358, -3.0945],
    [-4.0940, 2.8309, -2.5339, -5.5421, -0.0637, -0.2079, -1.8256],
    [-1.9111, 1.4152, -2.1610, 0.1079, -2.6038, 0.7130, -2.5187],
    [-3.1327, 0.8007, -1.0982, 0.5993, -2.0725, 1.3993, -2.2844],
    [0.2692, 1.5933, -0.2652, -0.6070, 0.0067, -0.2783, 0.7468],
    [0.1610, 0.0275, -1.4847, -0.2132, -0.5850, -0.4206, 0.1961],
    [-0.6212, -0.3101, -1.1345, -1.9855, 1.3342, -0.5772, -2.8429],
    [-0.1524, 1.2112, -1.1121, -2.1926, 0.6461, -1.5939, -1.0601],
    [-0.7472, 0.0161, -1.9578, -0.6690, -1.1216, -1.2560, -1.8171],
  ]

  static var data: Data { Data(base64Encoded: file)! }

  private static let file = """
    QURORVQgMQodCwAAeyJoZWFkcyI6MiwiaGlkZGVuIjo4LCJpbm5lciI6OCwibGF5ZXJzIjoxLCJsaW5lIjo4LCJvd24iOjQsInJvd3MiOjE2LCJzYWlk
    IjoxMCwic2hhcmUiOjAuNiwic29ydCI6InBpZWNlcyIsInNwYW5zIjp7ImJpYXMiOjAuNSwiZWRnZSI6MS4wLCJlbnRlciI6My4wLCJsZWF2ZSI6Mi4w
    LCJzdXJlIjowLjg1fSwic3RlcHMiOlsxXSwidGFibGVzIjpbeyJhdCI6MCwiY29sdW1ucyI6MTc4LCJraW5kIjoidGV4dCIsIm5hbWUiOiJsaXN0Iiwi
    cm93cyI6MX0seyJhdCI6MTc4LCJjb2x1bW5zIjo0LCJraW5kIjoiaTgiLCJuYW1lIjoicGllY2VzIiwicm93cyI6Mzl9LHsiYXQiOjQ5MCwiY29sdW1u
    cyI6NCwia2luZCI6ImYxNiIsIm5hbWUiOiJwbGFjZSIsInJvd3MiOjQwfSx7ImF0Ijo4MTAsImNvbHVtbnMiOjQsImtpbmQiOiJmMTYiLCJuYW1lIjoi
    Zmlyc3QuZ2FpbiIsInJvd3MiOjF9LHsiYXQiOjgxOCwiY29sdW1ucyI6NCwia2luZCI6ImYxNiIsIm5hbWUiOiJmaXJzdC5zaGlmdCIsInJvd3MiOjF9
    LHsiYXQiOjgyNiwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6InVwIiwicm93cyI6NH0seyJhdCI6ODc0LCJjb2x1bW5zIjo4LCJraW5kIjoi
    ZjE2IiwibmFtZSI6InVwLmFkZCIsInJvd3MiOjF9LHsiYXQiOjg5MCwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6IjAucSIsInJvd3MiOjh9
    LHsiYXQiOjk4NiwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIwLnEuYWRkIiwicm93cyI6MX0seyJhdCI6MTAwMiwiY29sdW1ucyI6OCwi
    a2luZCI6Imk4IiwibmFtZSI6IjAuayIsInJvd3MiOjh9LHsiYXQiOjEwOTgsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMC5rLmFkZCIs
    InJvd3MiOjF9LHsiYXQiOjExMTQsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiIwLnYiLCJyb3dzIjo4fSx7ImF0IjoxMjEwLCJjb2x1bW5z
    Ijo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAudi5hZGQiLCJyb3dzIjoxfSx7ImF0IjoxMjI2LCJjb2x1bW5zIjo4LCJraW5kIjoiaTgiLCJuYW1lIjoi
    MC5vIiwicm93cyI6OH0seyJhdCI6MTMyMiwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiIwLm8uYWRkIiwicm93cyI6MX0seyJhdCI6MTMz
    OCwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6IjAuZjEiLCJyb3dzIjo4fSx7ImF0IjoxNDM0LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2Iiwi
    bmFtZSI6IjAuZjEuYWRkIiwicm93cyI6MX0seyJhdCI6MTQ1MCwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6IjAuZjIiLCJyb3dzIjo4fSx7
    ImF0IjoxNTQ2LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAuZjIuYWRkIiwicm93cyI6MX0seyJhdCI6MTU2MiwiY29sdW1ucyI6OCwi
    a2luZCI6ImYxNiIsIm5hbWUiOiIwLm4xLmdhaW4iLCJyb3dzIjoxfSx7ImF0IjoxNTc4LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAu
    bjEuc2hpZnQiLCJyb3dzIjoxfSx7ImF0IjoxNTk0LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6IjAubjIuZ2FpbiIsInJvd3MiOjF9LHsi
    YXQiOjE2MTAsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoiMC5uMi5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjE2MjYsImNvbHVtbnMiOjQs
    ImtpbmQiOiJpOCIsIm5hbWUiOiJvd24iLCJyb3dzIjoxNn0seyJhdCI6MTc1NCwiY29sdW1ucyI6Nywia2luZCI6ImYxNiIsIm5hbWUiOiJzYXlzIiwi
    cm93cyI6MTZ9LHsiYXQiOjE5NzgsImNvbHVtbnMiOjgsImtpbmQiOiJpOCIsIm5hbWUiOiJsaWZ0Iiwicm93cyI6NDN9LHsiYXQiOjI0OTQsImNvbHVt
    bnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoibGlmdC5hZGQiLCJyb3dzIjoxfSx7ImF0IjoyNTEwLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFt
    ZSI6InN0ZXAwLmdhaW4iLCJyb3dzIjoxfSx7ImF0IjoyNTI2LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6InN0ZXAwLnNoaWZ0Iiwicm93
    cyI6MX0seyJhdCI6MjU0MiwiY29sdW1ucyI6OCwia2luZCI6Imk4IiwibmFtZSI6InN0ZXAwLm5lYXIiLCJyb3dzIjoyNH0seyJhdCI6MjgzMCwiY29s
    dW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5uZWFyLmFkZCIsInJvd3MiOjF9LHsiYXQiOjI4NDYsImNvbHVtbnMiOjgsImtpbmQiOiJp
    OCIsIm5hbWUiOiJzdGVwMC5taXgiLCJyb3dzIjo4fSx7ImF0IjoyOTQyLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6InN0ZXAwLm1peC5h
    ZGQiLCJyb3dzIjoxfSx7ImF0IjoyOTU4LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6Imxhc3QuZ2FpbiIsInJvd3MiOjF9LHsiYXQiOjI5
    NzQsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoibGFzdC5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjI5OTAsImNvbHVtbnMiOjcsImtpbmQi
    OiJpOCIsIm5hbWUiOiJvdXQiLCJyb3dzIjo4fSx7ImF0IjozMDc4LCJjb2x1bW5zIjo3LCJraW5kIjoiZjE2IiwibmFtZSI6Im91dC5hZGQiLCJyb3dz
    IjoxfSx7ImF0IjozMDkyLCJjb2x1bW5zIjo1LCJraW5kIjoiaTgiLCJuYW1lIjoiaGludC5saW5lIiwicm93cyI6MTZ9LHsiYXQiOjMyMzYsImNvbHVt
    bnMiOjUsImtpbmQiOiJmMTYiLCJuYW1lIjoiaGludC5saW5lLmFkZCIsInJvd3MiOjF9LHsiYXQiOjMyNDYsImNvbHVtbnMiOjUsImtpbmQiOiJpOCIs
    Im5hbWUiOiJoaW50LnBpZWNlIiwicm93cyI6OH0seyJhdCI6MzMxOCwiY29sdW1ucyI6NSwia2luZCI6ImYxNiIsIm5hbWUiOiJoaW50LnBpZWNlLmFk
    ZCIsInJvd3MiOjF9XSwidHJhaW5lZCI6eyJ3cml0dGVuQXQiOjF9LCJ2ZXJzaW9uIjoxLCJ3aW5kb3ciOjQwLCJ3b3JkIjo0fVtQQURdCltVTktdCltD
    TFNdCltTRVBdCltNQVNLXQp0aGUKc2hvdwppcwpicm91Z2h0CnRvCnlvdQpieQpleGFtcGxlCm1hdHRyZXNzCmdvCmNvZGUKZm9yCnBlcmNlbnQKb2Zm
    CmFuZAp3ZQonCnJlCmJhY2sKdG9kYXkKdGFsawphYm91dApyaXZlcgojI3MKIyNlcnMKYQojI24KLgosCi8KPwpjb20KMjAKcHJvbW8y9dQ7i7TDO+ZO
    2jsmDss7iN7iO1tGjTtqGV071XN3O+F7hjuAGKI7EOK0OyZekDtbNU87QhBHOyaHNjwDV7c6OAheO3YLNzt6ZpM7Lh2xO9Mp0Tu4dhs8Wk4CO0Qo1ztf
    GxQ7KinrO5YHeTsROEk7lBkIPOyl4Ttu3Xs7Y7O3OrWjhTub1ok7AqK2O+BLwzsjR1I7pMCIO2ZGyzoXpn9MgxF/mkGB9wid7iqBf700938I//7qLH/0
    HjCBjW1rO38+D4HCwil/3ThTa4GG86p/4ui4f3/1FQmmfwJ3YnAaf3+GVXKooVSBo+p/JIHm49wg9gd/MH8YvtkcfwADWBeBfznl7wHugXG8gVkCgfnA
    CO5/+9+yL38uBph//v/WBH9/G1Ia7fyBJtN/xxBFf6azgerfRH9gLPp+OXIwf7efPEM4O6hdvDg5wTsStnO3SzkQMSKzyLDdOmI4dbLQuwM5VzsHuGG5
    EjsSPHS7wLXQPEY2g7ofvJ08RztwNAC8ZjY+O+q6lLUOPW06G7kcuo47laYTvN23TTPbOea1lbvKNAM8E7sKuUg6Dzk1uTG7Wz0yOL2747ZZNE09nS+X
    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
    VbI3NKesF7g=
    """.split(separator: "\n").joined()
}
