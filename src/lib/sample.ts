// Sample data for the demo. The syllabus is a standard B.Tech Operating Systems outline. The three papers are
// SAMPLE questions written for this demo in the style of university papers; they are not official past papers.
// "expected" is the topic each question was written for; scripts/eval.ts measures the AI's mapping against it.
export const SAMPLE_SUBJECT = "Operating Systems (sample)";
export const SAMPLE_SYLLABUS = "Unit I: Introduction - Operating system functions and services, Types of operating systems (batch, time-sharing, real-time), System calls, Operating system structure (monolithic, layered, microkernel)\nUnit II: Process Management - Process concept and process control block, Process states and transitions, Threads and multithreading models, CPU scheduling algorithms (FCFS, SJF, Round Robin, Priority), Scheduling criteria\nUnit III: Process Synchronization and Deadlocks - Critical section problem, Semaphores and mutex locks, Classical synchronization problems (producer-consumer, readers-writers, dining philosophers), Deadlock characterization, Deadlock prevention and avoidance (Banker's algorithm), Deadlock detection and recovery\nUnit IV: Memory Management - Contiguous memory allocation and fragmentation, Paging and page tables, Segmentation, Virtual memory and demand paging, Page replacement algorithms (FIFO, LRU, Optimal), Thrashing\nUnit V: Storage and File Systems - File concepts and access methods, Directory structures, File allocation methods (contiguous, linked, indexed), Disk scheduling algorithms (FCFS, SSTF, SCAN, C-SCAN), RAID levels";
export const SAMPLE_PAPERS: { label: string; year: number; text: string }[] = [
  { label: "Sample paper 2023", year: 2023, text: "Section A\nAttempt all questions.\nQ1. What is an operating system? Explain the main services it provides to users and programs. [7]\nQ2. Differentiate between batch, time-sharing and real-time operating systems with examples. [7]\nQ3. Draw the process state diagram and explain each transition. [7]\nQ4. Consider processes P1 to P4 with burst times 8, 4, 9 and 5 ms. Draw Gantt charts for FCFS and Round Robin with quantum 3 ms and compute average waiting time. [10]\nQ5. What is the critical section problem? State the three requirements a solution must satisfy. [7]\nQ6. Explain the dining philosophers problem and give a solution using semaphores. [10]\nQ7. Explain the Banker's algorithm for deadlock avoidance. For the given allocation and maximum matrices, find whether the system is in a safe state. [10]\nQ8. What is paging? Explain address translation with a page table and a TLB. [7]\nQ9. For the reference string 7, 0, 1, 2, 0, 3, 0, 4, 2, 3 with 3 frames, count page faults using FIFO and LRU page replacement. [10]\nQ10. What is thrashing? How can the working set model prevent it? [7]\nQ11. Explain contiguous, linked and indexed file allocation methods with their advantages. [7]\nQ12. A disk queue has requests 98, 183, 37, 122, 14, 124, 65, 67 with the head at 53. Compute total head movement for SSTF and SCAN. [10]" },
  { label: "Sample paper 2024", year: 2024, text: "Section A\nAttempt all questions.\nQ1. What is a system call? Explain the types of system calls with examples. [7]\nQ2. Compare monolithic, layered and microkernel operating system structures. [7]\nQ3. What is a process control block? List the information it stores. [7]\nQ4. Explain user-level and kernel-level threads and the many-to-one, one-to-one and many-to-many models. [7]\nQ5. Define CPU utilisation, throughput, turnaround time, waiting time and response time. [7]\nQ6. Given burst times and arrival times for five processes, draw Gantt charts for SJF and Round Robin (quantum 2) and find the average turnaround time. [10]\nQ7. What is a semaphore? Differentiate between a binary semaphore and a counting semaphore. [7]\nQ8. State the four necessary conditions for a deadlock. [7]\nQ9. Apply the Banker's algorithm to the given resource allocation state and determine a safe sequence. Can a request (1, 0, 2) from P1 be granted immediately? [10]\nQ10. Explain external and internal fragmentation. How does compaction help? [7]\nQ11. Calculate the number of page faults for LRU and Optimal page replacement for the reference string 1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5 with 3 frames. [10]\nQ12. Explain RAID levels 0, 1 and 5. [7]" },
  { label: "Sample paper 2025", year: 2025, text: "Section A\nAttempt all questions.\nQ1. Explain the functions of an operating system as a resource manager. [7]\nQ2. Explain the producer-consumer problem and solve it with semaphores. [10]\nQ3. How can a deadlock be detected? Explain recovery from deadlock. [7]\nQ4. Use the Banker's algorithm to check whether the system below is in a safe state and find the safe sequence. [10]\nQ5. Draw Gantt charts for FCFS, SJF and priority scheduling for the given processes and compare the average waiting times. [10]\nQ6. Explain segmentation with a neat diagram. How is it different from paging? [7]\nQ7. What is virtual memory? Explain demand paging and the steps in handling a page fault. [7]\nQ8. For the reference string 7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3 with 4 frames, find page faults using FIFO, LRU and Optimal. [10]\nQ9. What causes thrashing and how does the page-fault frequency scheme control it? [7]\nQ10. Explain single-level, two-level and tree-structured directory structures. [7]\nQ11. Requests for cylinders 82, 170, 43, 140, 24, 16, 190 arrive with the head at 50. Find total head movement for FCFS, SCAN and C-SCAN. [10]\nQ12. Explain sequential, direct and indexed file access methods. [7]" },
];
export const SAMPLE_EXPECTED: Record<string, string> = {
 "Sample-paper-2023-q1": "Operating system functions",
 "Sample-paper-2023-q2": "Types of operating systems",
 "Sample-paper-2023-q3": "Process states",
 "Sample-paper-2023-q4": "CPU scheduling algorithms",
 "Sample-paper-2023-q5": "Critical section problem",
 "Sample-paper-2023-q6": "Classical synchronization problems",
 "Sample-paper-2023-q7": "Deadlock prevention and avoidance",
 "Sample-paper-2023-q8": "Paging and page tables",
 "Sample-paper-2023-q9": "Page replacement algorithms",
 "Sample-paper-2023-q10": "Thrashing",
 "Sample-paper-2023-q11": "File allocation methods",
 "Sample-paper-2023-q12": "Disk scheduling algorithms",
 "Sample-paper-2024-q1": "System calls",
 "Sample-paper-2024-q2": "Operating system structure",
 "Sample-paper-2024-q3": "Process concept",
 "Sample-paper-2024-q4": "Threads and multithreading",
 "Sample-paper-2024-q5": "Scheduling criteria",
 "Sample-paper-2024-q6": "CPU scheduling algorithms",
 "Sample-paper-2024-q7": "Semaphores and mutex locks",
 "Sample-paper-2024-q8": "Deadlock characterization",
 "Sample-paper-2024-q9": "Deadlock prevention and avoidance",
 "Sample-paper-2024-q10": "Contiguous memory allocation",
 "Sample-paper-2024-q11": "Page replacement algorithms",
 "Sample-paper-2024-q12": "RAID levels",
 "Sample-paper-2025-q1": "Operating system functions",
 "Sample-paper-2025-q2": "Classical synchronization problems",
 "Sample-paper-2025-q3": "Deadlock detection and recovery",
 "Sample-paper-2025-q4": "Deadlock prevention and avoidance",
 "Sample-paper-2025-q5": "CPU scheduling algorithms",
 "Sample-paper-2025-q6": "Segmentation",
 "Sample-paper-2025-q7": "Virtual memory and demand paging",
 "Sample-paper-2025-q8": "Page replacement algorithms",
 "Sample-paper-2025-q9": "Thrashing",
 "Sample-paper-2025-q10": "Directory structures",
 "Sample-paper-2025-q11": "Disk scheduling algorithms",
 "Sample-paper-2025-q12": "File concepts and access methods"
};
