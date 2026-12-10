// Second sample, used as a held-out check: the matching thresholds in analyse.ts were tuned on the Operating Systems
// sample only, and this Database Management Systems set was written afterwards and never used for tuning.
// These are SAMPLE questions written for this demo in the style of university papers; they are not official papers.
export const DBMS_SUBJECT = "Database Management Systems (sample)";
export const DBMS_SYLLABUS = [
  "Unit I: Introduction - Database system architecture and data independence, ER model and ER diagrams, Relational model and keys, Relational algebra",
  "Unit II: SQL - SQL queries and joins, Aggregate functions and GROUP BY, Views and triggers, Nested queries (subqueries)",
  "Unit III: Normalization - Functional dependencies and closure, Normal forms (first, second and third normal form), BCNF, Lossless decomposition and dependency preservation",
  "Unit IV: Transactions - ACID properties, Serializability and conflict graphs, Two-phase locking, Deadlock handling in databases, Recovery with log and checkpoints",
  "Unit V: Storage and Indexing - B+ tree indexing, Hashing and hash indexes, Query optimisation, NoSQL databases (document, key-value, graph)",
].join("\n");
export const DBMS_PAPERS: { label: string; year: number; text: string }[] = [
  { label: "DBMS sample 2023", year: 2023, text: [
    "Attempt all questions.",
    "Q1. Explain the three-schema architecture of a DBMS. What is data independence? [7]",
    "Q2. Draw an ER diagram for a hospital management system with doctors, patients and appointments. [10]",
    "Q3. Explain primary key, candidate key, super key and foreign key with examples. [5]",
    "Q4. Write SQL queries to display employees along with their department names, and to list departments that have no employees. [7]",
    "Q5. Compute the closure of {A} given the dependencies A->B, B->C and CD->E. Find all candidate keys of R(A,B,C,D,E). [10]",
    "Q6. Define BCNF. Give an example of a relation that is in 3NF but not in BCNF. [7]",
    "Q7. What are the ACID properties? Explain each with a bank transfer example. [7]",
    "Q8. Draw the precedence graph for the given schedule and say whether it is conflict serializable. [10]",
    "Q9. Explain the structure of a B+ tree. Insert the keys 10, 20, 5, 6, 12, 30, 7, 17 into a B+ tree of order 4. [10]",
  ].join("\n") },
  { label: "DBMS sample 2024", year: 2024, text: [
    "Attempt all questions.",
    "1. Explain the components of a database management system and the role of the database administrator. (7 marks)",
    "2. Explain generalisation, specialisation and aggregation in the extended ER model with examples. (7 marks)",
    "3. Explain the selection, projection, union, set difference and join operations of relational algebra with examples. (7 marks)",
    "4. Explain the different types of joins in SQL (inner, left, right and full outer) with examples. (7 marks)",
    "5. Explain aggregate functions in SQL. Write a query using GROUP BY and HAVING to find departments whose average salary is above 50000. (7 marks)",
    "6. What is a trigger? Write a trigger that records every salary update in an audit table. (7 marks)",
    "7. Given R(A,B,C,D,E) with A->BC, CD->E, B->D and E->A, find the closure of {A} and all candidate keys. (10 marks)",
    "8. What is a lossless-join decomposition? Check whether splitting R(A,B,C) into R1(A,B) and R2(B,C) is lossless when B->C holds. (7 marks)",
    "9. Explain the two-phase locking protocol. How does strict 2PL differ from basic 2PL? (7 marks)",
    "10. Explain the wait-for graph method for detecting deadlock among transactions. (7 marks)",
    "11. Explain static hashing and extendible hashing with an example. (7 marks)",
  ].join("\n") },
  { label: "DBMS sample 2025", year: 2025, text: [
    "Attempt all questions.",
    "Q1. Explain the three-level architecture of a database system, and logical and physical data independence. [7]",
    "Q2. Design an ER diagram for a library management system and convert it into relational tables. [10]",
    "Q3. Explain super key, candidate key and primary key. How is a primary key different from a UNIQUE constraint? [5]",
    "Q4. Using a correlated subquery, find the employees whose salary is higher than the average salary of their own department. [7]",
    "Q5. What is a view? Explain how views provide security and logical data independence. Can every view be updated? [7]",
    "Q6. Compute the closure of {A,B} for the given set of functional dependencies and decide whether it is a superkey. [7]",
    "Q7. Normalise the given relation to 1NF, 2NF and 3NF step by step, showing the partial and transitive dependencies. [10]",
    "Q8. Explain the ACID properties and the states of a transaction with a state diagram. [7]",
    "Q9. Test the given schedule for conflict serializability. Is it also view serializable? [10]",
    "Q10. Explain log-based recovery: deferred and immediate update, checkpoints, undo and redo. [10]",
    "Q11. Compare relational databases with NoSQL databases. Explain document, key-value and graph stores. [7]",
    "Q12. Explain the steps of query processing and how a query optimiser chooses a plan using cost estimates. [7]",
  ].join("\n") },
];
// The topic each question was written for (prefix of the syllabus topic), used only by scripts/eval.ts.
const E = (y: string, names: string[]) => Object.fromEntries(names.map((n, i) => ["DBMS-sample-" + y + "-q" + (i + 1), n]));
export const DBMS_EXPECTED: Record<string, string> = {
  ...E("2023", ["Database system architecture", "ER model", "Relational model and keys", "SQL queries and joins", "Functional dependencies", "BCNF", "ACID", "Serializability", "B+ tree"]),
  ...E("2024", ["Database system architecture", "ER model", "Relational algebra", "SQL queries and joins", "Aggregate functions", "Views and triggers", "Functional dependencies", "Lossless decomposition", "Two-phase locking", "Deadlock handling", "Hashing"]),
  ...E("2025", ["Database system architecture", "ER model", "Relational model and keys", "Nested queries", "Views and triggers", "Functional dependencies", "Normal forms", "ACID", "Serializability", "Recovery", "NoSQL", "Query optimisation"]),
};
