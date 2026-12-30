export interface LabelledPair {
  a: string;
  b: string;
  expected: "same" | "related" | "different";
  note: string;
}

/**
 * 32 labelled question pairs (English, Tamil, mixed, numerical) for precision/recall evaluation.
 */
export const LABELLED_PAIRS: LabelledPair[] = [
  // SAME (12 pairs)
  { a: "Explain the TCP three-way handshake.", b: "Describe the 3-way handshake mechanism in TCP.", expected: "same", note: "wording variation" },
  { a: "What is congestion control in TCP?", b: "Define TCP congestion control.", expected: "same", note: "definition" },
  { a: "Explain the OSI seven-layer reference model.", b: "Describe all 7 layers of the OSI model with functions.", expected: "same", note: "OSI layers" },
  { a: "Discuss Dijkstra's shortest path algorithm.", b: "Explain shortest path routing using Dijkstra algorithm.", expected: "same", note: "algorithm" },
  { a: "What is meant by Subnetting?", b: "Define subnetting in IPv4 addressing.", expected: "same", note: "subnetting" },
  { a: "Explain sliding window protocol.", b: "Describe the working of sliding window flow control protocol.", expected: "same", note: "flow control" },
  { a: "How does DNS resolve a domain name?", b: "Explain the DNS name resolution process.", expected: "same", note: "DNS" },
  { a: "Explain CSMA/CD protocol in detail.", b: "Discuss the working principle of CSMA/CD.", expected: "same", note: "MAC" },
  { a: "What is BGP routing protocol?", b: "Define Border Gateway Protocol (BGP).", expected: "same", note: "abbreviation" },
  { a: "TCP முவ்வழி கைகுலுக்கல் விளக்குக.", b: "Explain the TCP three-way handshake.", expected: "same", note: "Tamil-English cross-lingual" },
  { a: "OSI ஏழு அடுக்கு மாதிரியை விவரிக்கவும்.", b: "Describe the seven layers of the OSI model.", expected: "same", note: "Tamil-English cross-lingual" },
  { a: "நெட்வொர்க் டோபாலஜி என்றால் என்ன?", b: "What is network topology?", expected: "same", note: "Tamil definition" },

  // RELATED (12 pairs — must NOT merge!)
  { a: "Explain TCP.", b: "Compare TCP and UDP.", expected: "related", note: "explain vs compare" },
  { a: "Define congestion control.", b: "Explain slow start and congestion avoidance in TCP.", expected: "related", note: "narrow vs deep" },
  { a: "Explain IPv4 header format.", b: "Compare IPv4 and IPv6 header formats.", expected: "related", note: "single vs comparison" },
  { a: "Calculate CRC for 1011001 with divisor 1011.", b: "Calculate CRC for 1101011 with divisor 1101.", expected: "related", note: "different numeric values" },
  { a: "Find subnet mask for 192.168.1.0/26.", b: "Find subnet mask for 10.0.0.0/18.", expected: "related", note: "different numeric values" },
  { a: "Explain HTTP protocol.", b: "Explain HTTPS and TLS handshake.", expected: "related", note: "distinct security scope" },
  { a: "Describe Distance Vector routing.", b: "Compare Distance Vector and Link State routing.", expected: "related", note: "single vs compare" },
  { a: "Explain Stop-and-Wait ARQ.", b: "Explain Go-Back-N ARQ.", expected: "related", note: "sibling ARQ protocols" },
  { a: "What is symmetric key encryption?", b: "Explain RSA public key encryption.", expected: "related", note: "crypto types" },
  { a: "Explain DHCP.", b: "Explain NAT and DHCP together.", expected: "related", note: "broader scope" },
  { a: "TCP மற்றும் UDP வேறுபடுத்துக.", b: "Explain TCP congestion control.", expected: "related", note: "Tamil compare vs explain" },
  { a: "Describe packet switching.", b: "Compare circuit switching and packet switching.", expected: "related", note: "single vs compare" },

  // DIFFERENT (8 pairs)
  { a: "Explain the TCP three-way handshake.", b: "Define optical fiber cable attenuation.", expected: "different", note: "transport vs physical" },
  { a: "Explain DNS resolution.", b: "Derive Nyquist bit rate formula.", expected: "different", note: "application vs physical" },
  { a: "Describe SMTP mail transfer.", b: "Explain Hamming code error correction.", expected: "different", note: "email vs error code" },
  { a: "What is a firewall?", b: "Calculate propagation delay for 1000 km link.", expected: "different", note: "security vs delay math" },
  { a: "Explain SNMP architecture.", b: "Describe Manchester line encoding.", expected: "different", note: "mgmt vs encoding" },
  { a: "Explain ARP protocol.", b: "What is normalization in DBMS?", expected: "different", note: "different subject" },
  { a: "What is FTP?", b: "Explain CRC polynomial division.", expected: "different", note: "app vs data link" },
  { a: "DNS என்றால் என்ன?", b: "ஆப்டிகல் ஃபைபர் கேபிளின் நன்மைகளை எழுதுக.", expected: "different", note: "Tamil unrelated" },
];

export function computeMergeMetrics(
  predictions: Array<{ expected: LabelledPair["expected"]; predicted: LabelledPair["expected"] }>
): { tp: number; fp: number; fn: number; precision: number; recall: number } {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const p of predictions) {
    const expSame = p.expected === "same";
    const predSame = p.predicted === "same";
    if (expSame && predSame) tp += 1;
    else if (!expSame && predSame) fp += 1;
    else if (expSame && !predSame) fn += 1;
  }
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  return {
    tp,
    fp,
    fn,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
  };
}
