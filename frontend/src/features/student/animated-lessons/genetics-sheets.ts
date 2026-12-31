/** What goes on the printed page of each genetics lesson. `null` in a table is a space with nothing to fill. */
export type GeneticsSheet = {
  title: string; instructions: string;
  picture: { ask: string; alt: string; head: string[]; rows: [label: string, ...answers: string[]][] };
  words: [meaning: string, word: string][];
  facts: [text: string, answer: "True" | "False"][];
  square?: { ask: string; top: [string, string]; side: [string, string]; cells: [string, string, string, string]; then: [question: string, answer: string][] };
  table?: { ask: string; head: string[]; rows: [label: string, ...answers: string[]][] };
  explain: [question: string, answer: string][];
};

export const SHEETS: Record<string, GeneticsSheet> = {
  variation: {
    title: "Variation", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Look at the two graphs. Name the kind of variation and give one example of each.", alt: "Graph A has four separate bars. Graph B is a smooth bell curve.", head: ["Graph", "Kind of variation", "Example"], rows: [["A", "Discontinuous", "Blood group"], ["B", "Continuous", "Height or body mass"]] },
    words: [["Differences between individuals of one species", "Variation"], ["Paired chromosomes swap pieces", "Crossing over"], ["The cell division that makes gametes", "Meiosis"], ["The source of completely new alleles", "Mutation"]],
    facts: [["Skin colour is a continuous feature.", "True"], ["The environment changes your blood group.", "False"], ["Any sperm can meet any egg.", "True"], ["Many genes act together to affect height.", "True"]],
    table: { ask: "Compare the two kinds of variation.", head: ["", "Discontinuous", "Continuous"], rows: [["Groups or a range?", "Separate groups", "A full range"], ["How many genes?", "One or a few", "Many"], ["Effect of the environment", "Hardly any", "Has an effect"]] },
    explain: [["Two maize plants have the same genes, but one is taller. Give a reason. Is this difference inherited?", "The environment was different, for example richer soil or more water. This difference is not inherited."], ["A new disease enters a field. Why is it safer if the plants vary?", "Some plants may resist the disease. They survive and pass on their alleles, so the whole crop is not lost."]],
  },
  dna: {
    title: "DNA and RNA", instructions: "Watch the lesson first. A = adenine, T = thymine, C = cytosine, G = guanine, U = uracil.",
    picture: { ask: "Use the DNA strand in the picture. Write the strand that pairs with it.", alt: "One DNA strand with the bases T, A, C, G, G, A, and six empty spaces under it.", head: ["Copy to make", "Order of bases"], rows: [["The other DNA strand", "A T G C C T"], ["Messenger RNA", "A U G C C U"]] },
    words: [["A sugar, a phosphate and a base", "Nucleotide"], ["DNA copies itself", "Replication"], ["A gene is copied into messenger RNA", "Transcription"], ["Three bases that code for one amino acid", "Codon"]],
    facts: [["DNA is a double helix.", "True"], ["RNA contains thymine.", "False"], ["Transcription happens in the nucleus.", "True"], ["In DNA, A pairs with G.", "False"]],
    table: { ask: "Compare DNA and RNA.", head: ["", "DNA", "RNA"], rows: [["Number of strands", "Two", "Usually one"], ["Sugar", "Deoxyribose", "Ribose"], ["Bases", "A, T, C, G", "A, U, C, G"]] },
    explain: [["In a piece of DNA, 30% of the bases are adenine. What percentage is guanine? Show how you know.", "20%. A pairs with T, so T is also 30%. That leaves 40% for C and G, which are equal, so each is 20%."], ["Each new DNA molecule has one old strand and one new strand. Explain how this happens.", "The two old strands separate. Free nucleotides pair with each one, and an enzyme joins them into a new strand."]],
  },
  blood: {
    title: "Blood groups and incomplete dominance", instructions: "Watch the lesson first. Iᴬ and Iᴮ are codominant. Iᴼ is recessive to both.",
    picture: { ask: "Look at the antigens on each red blood cell. Write the blood group and every genotype it could have.", alt: "Cell 1 has round markers. Cell 2 has square markers. Cell 3 has both. Cell 4 has none.", head: ["Cell", "Group", "Genotypes"], rows: [["1", "A", "IᴬIᴬ or IᴬIᴼ"], ["2", "B", "IᴮIᴮ or IᴮIᴼ"], ["3", "AB", "IᴬIᴮ"], ["4", "O", "IᴼIᴼ"]] },
    words: [["The heterozygote is in between", "Incomplete dominance"], ["Both alleles show fully", "Codominance"], ["A gene with more than two alleles", "Multiple alleles"], ["The injection for a Rhesus negative mother", "Anti-D"]],
    facts: [["One person has three ABO alleles.", "False"], ["Rhesus positive is dominant.", "True"], ["Two group O parents normally have only group O children.", "True"], ["Blood groups can prove who the father is.", "False"]],
    square: { ask: "A mother is IᴬIᴼ and a father is IᴮIᴼ. Complete the Punnett square.", top: ["Iᴬ", "Iᴼ"], side: ["Iᴮ", "Iᴼ"], cells: ["IᴬIᴮ", "IᴮIᴼ", "IᴬIᴼ", "IᴼIᴼ"], then: [["Possible groups", "AB, A, B and O"], ["Chance of group O", "1 in 4"]] },
    explain: [["Two pink four o'clock flowers are crossed. Predict the colours of the offspring and their ratio.", "1 red : 2 pink : 1 white, because each pink parent has one red and one white allele and neither is fully dominant."], ["A man with group AB is named as the father of a group O child. What do the blood groups suggest?", "He would pass on Iᴬ or Iᴮ, so he cannot normally be the father. A DNA test is needed to be sure."]],
  },
  sexlink: {
    title: "Sex determination and sex linkage", instructions: "Watch the lesson first. Xᴮ is the allele for normal colour vision and Xᵇ is the allele for colour blindness.",
    picture: { ask: "Name each sex chromosome. Who has it?", alt: "Chromosome 1 is large. Chromosome 2 is much smaller.", head: ["Chromosome", "Name", "Who has it?"], rows: [["1", "X", "Females and males"], ["2", "Y", "Males only"]] },
    words: [["Has one recessive allele, but is not affected", "Carrier"], ["A gene on a sex chromosome", "Sex-linked"], ["A condition in which blood is slow to clot", "Haemophilia"], ["The sex chromosomes of a female", "XX"]],
    facts: [["The sperm decides the sex of the baby.", "True"], ["The Y chromosome carries more genes than the X.", "False"], ["A father gives his X to his sons.", "False"], ["A father gives his X to all his daughters.", "True"]],
    square: { ask: "A carrier mother (XᴮXᵇ) and a father with normal vision (XᴮY). Complete the Punnett square.", top: ["Xᴮ", "Xᵇ"], side: ["Xᴮ", "Y"], cells: ["XᴮXᴮ", "XᴮXᵇ", "XᴮY", "XᵇY"], then: [["Daughters who are carriers", "Half"], ["Sons who are colour blind", "Half"]] },
    explain: [["Why is red-green colour blindness more common in males than in females?", "The allele is recessive and on the X. A male has only one X, so one copy is enough. A female needs two copies."], ["A colour-blind man marries a woman with two normal alleles. What do you expect in their children?", "All the daughters are carriers (XᴮXᵇ) and all the sons have normal vision (XᴮY). No child is colour blind."]],
  },
  mutation: {
    title: "Mutations", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Compare each chromosome with the normal one. Name the mutation and say what changed.", alt: "Normal: A B C D E. Chromosome 1: A B D E. Chromosome 2: A B C C D E. Chromosome 3: A D C B E.", head: ["", "Mutation", "What changed?"], rows: [["1", "Deletion", "C is lost"], ["2", "Duplication", "C is repeated"], ["3", "Inversion", "B C D is turned round"]] },
    words: [["A change in the genetic material", "Mutation"], ["One base is replaced by another", "Substitution"], ["A piece moves to another chromosome", "Translocation"], ["The pigment missing in albinism", "Melanin"]],
    facts: [["All mutations are harmful.", "False"], ["X-rays can make mutations more likely.", "True"], ["Albinism is a curse.", "False"], ["A mutation in a skin cell passes to your children.", "False"]],
    table: { ask: "Complete the table.", head: ["Condition", "What changed?", "One fact about it"], rows: [["Sickle cell disease", "One base in a gene", "Cells bend when oxygen is low"], ["Albinism (common forms)", "A recessive gene", "Skin needs sun protection"], ["Down syndrome", "Extra chromosome 21", "Usually 47 chromosomes"]] },
    explain: [["Why does an insertion often have a greater effect than a substitution?", "It shifts every codon that follows, so many amino acids can change. A substitution changes one codon."], ["How can the sickle cell allele be both harmful and useful?", "Two copies cause sickle cell disease. One copy usually causes no illness and gives some protection against severe malaria."]],
  },
  pedigree: {
    title: "Pedigree charts", instructions: "Watch the lesson first. N is the normal allele and n is the allele for albinism.",
    picture: { ask: "Shaded people have albinism. Write the genotype of each numbered person.", alt: "A family tree. Parents 1 and 2 are not affected. Their daughter 3 is affected. Daughter 4 is not affected and marries an affected man. Of their children, daughter 5 is not affected and son 6 is affected.", head: ["Person", "Genotype", "Person", "Genotype"], rows: [["1", "Nn", "4", "Nn"], ["2", "Nn", "5", "Nn"], ["3", "nn", "6", "nn"]] },
    words: [["The shape for a male", "Square"], ["The shape for a female", "Circle"], ["How an affected person is shown", "Shaded"], ["Has a hidden recessive allele", "Carrier"]],
    facts: [["A line across joins two parents.", "True"], ["Two unaffected parents can have an affected child.", "True"], ["A chart tells you exactly what will happen.", "False"], ["With X-linked conditions, fathers pass it to sons.", "False"]],
    square: { ask: "Persons 1 and 2 are expecting another baby. Complete the Punnett square.", top: ["N", "n"], side: ["N", "n"], cells: ["NN", "Nn", "Nn", "nn"], then: [["Chance of albinism", "1 in 4"], ["Chance of a carrier", "1 in 2"]] },
    explain: [["How does this chart show that the allele for albinism is recessive?", "Parents 1 and 2 are not affected, but their daughter is. The allele was hidden in both parents."], ["In another family only males are affected, and the condition passes through unaffected mothers. What does this suggest?", "A recessive allele on the X chromosome. The mothers are carriers."]],
  },
  uses: {
    title: "Uses of genetics", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Compare each DNA profile with the one from the crime scene.", alt: "Four DNA profiles. The bands of suspect 3 are in the same places as the bands from the scene.", head: ["Question", "Answer"], rows: [["Which suspect matches?", "Suspect 3"], ["How do you know?", "All the bands match"]] },
    words: [["A ring of bacterial DNA", "Plasmid"], ["Choosing parents with useful features", "Selective breeding"], ["Treating a disorder by changing a gene", "Gene therapy"], ["Advice for a family about its risk", "Genetic counselling"]],
    facts: [["Bacteria can make human insulin.", "True"], ["Identical twins have different DNA profiles.", "False"], ["Selective breeding is thousands of years old.", "True"], ["The counsellor decides for the family.", "False"]],
    table: { ask: "Give one benefit and one concern for each use.", head: ["Use", "Benefit", "Concern"], rows: [["Bt cotton", "Less pest damage", "Pests may become resistant"], ["Gene therapy", "Can treat a disorder", "Very costly"], ["DNA profiles", "Can link a person to a scene", "Who may see the data?"]] },
    explain: [["Put these in order and explain: the bacteria multiply, the plasmid is cut, the insulin gene is joined in.", "The plasmid is cut by enzymes, the insulin gene is joined in and the plasmid enters a bacterium. The bacteria then multiply and make insulin."], ["Should a school keep the genetic information of its learners? Give one reason for and one against.", "Your own view, with both sides. For example, it might help with health needs, but it is private and could be used unfairly."]],
  },
};
