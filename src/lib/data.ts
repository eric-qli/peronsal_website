export const siteConfig = {
  name: "Eric Li",
  title: "Software Engineer / Computer Science & Statistics",
  intro:
    "BSc Computer Science (Specialist) and Statistics (Major) at the University of Toronto, with experience in data engineering, full-stack development, and AI-powered application tooling.",
  email: "eric.qi.li@outlook.com",
  phone: "778-929-1402",
  links: {
    github: "https://github.com/eric-qli",
    linkedin: "https://www.linkedin.com/in/eric-li-eqli/",
    resume: "/resume.pdf",
  },
};

export const educationContent = {
  school: "University of Toronto",
  degree: "BSc, Computer Science (Specialist), Statistics (Major)",
  period: "Sep 2021 – Jun 2026",
  location: "Toronto, ON",
  coursework: ["Operating Systems", "Databases", "AI", "NLP"],
};

export const aboutContent = {
  paragraph:
    "I'm a Computer Science and Statistics graduate from the University of Toronto with hands-on experience building production data pipelines, backend services, and NLP systems. At Quantumera AI, I worked as a Software Development Engineer Intern building AWS-backed data validation pipelines for transportation data. At Royal Bank of Canada, I worked as a Data Engineer on CDC pipelines, transit hierarchy tooling, and incident report classification. At Deutsche Telekom, I built office automation workflows with Spring Boot and Camunda. I've also built full-stack projects including an AI-powered job application platform and personal portfolio.",
};

export const experiences = [
  {
    company: "Quantumera AI",
    role: "Software Development Engineer Intern",
    period: "May 2025 – August 2025",
    location: "San Francisco, CA",
    highlights: [
      "Gathered transportation data from datasets and public APIs, processed data using SQS, and managed storage in S3, enabling scalable AI-driven transportation solutions.",
      "Developed a validation pipeline and deployed a backend service on AWS EC2 to validate transportation data and support downstream processing.",
    ],
  },
  {
    company: "Royal Bank of Canada",
    role: "Data Engineer Intern",
    period: "May 2024 – April 2025",
    location: "Toronto, ON",
    highlights: [
      "Built a full-stack risk hierarchy management platform using React, Node.js, and PostgreSQL to align transit, office, branch, and legal-entity data across multiple source systems.",
      "Developed Python data pipelines to ingest database and Excel data, normalize inconsistent formats, and transform nested JSON into a recursive hierarchy model for downstream validation.",
      "Implemented validation checks to detect hierarchy mismatches and mutual-exclusivity conflicts, helping business stakeholders identify ownership and legal-entity changes.",
      "Consolidated 2,000+ RBC branch and office records into a searchable source of truth, ensuring risk events were mapped to the correct organizational identifiers.",
      "Designed a Python CDC service that monitors 2,000+ organizational records and cross-validates structural changes against 16,000+ employee records.",
      "Prototyped an NLP pipeline using spaCy to analyze 10,000+ historical risk-event records and automate classification of event type, business line, and root cause.",
    ],
  },
  {
    company: "Deutsche Telekom",
    role: "Software Development Engineer Intern",
    period: "May 2023 – August 2023",
    location: "Beijing, China",
    highlights: [
      "Developed an office-automation web application using Spring Boot and Camunda, implementing backend services, CRUD operations, and workflow APIs.",
      "Modeled approval processes as BPMN workflows and built REST APIs for CRUD and workflow actions, using Camunda to manage process state, task assignment, and submit-review-approve transitions.",
    ],
  },
];

export const projects = [
  {
    title: "AI Job Application Platform & Personal Portfolio",
    period: "May 2026 – Present",
    description:
      "Built a full-stack AI-powered job application platform and personal portfolio using Next.js, TypeScript, Supabase, and PostgreSQL, with a job tracker, OpenAI-powered job description analysis, tailored cover letter generation, and resume recommendations, deployed on Vercel.",
    tags: [
      "Next.js",
      "TypeScript",
      "Supabase",
      "PostgreSQL",
      "OpenAI API",
      "Vercel",
    ],
    github: "https://github.com/eric-qli",
    demo: "https://ericqli.ca",
    gradient: "from-cyan-500/60 via-blue-600/40 to-indigo-600/30",
  },
  {
    title: "Mini Operating System Kernel",
    period: "Feb 2026 – Present",
    description:
      "Implemented a lightweight x86-64 OS kernel in C on the Unicorn CPU emulator, supporting process management and core system calls. Built a system-call dispatch path that captures syscall instructions, extracts syscall numbers and arguments from CPU registers, dispatches handlers through a syscall table, and restores process context. Implemented per-process 4 KiB address spaces with bounds-checked user/kernel memory access and fork() via full memory and register-context replication.",
    tags: ["C", "CMake", "Unicorn Engine"],
    github: "https://github.com/eric-qli/mini-os",
    demo: "https://github.com/eric-qli/mini-os",
    gradient: "from-emerald-500/60 via-teal-600/40 to-cyan-600/30",
  },
  {
    title: "Scriptorium Code Template Manager",
    period: "Jan 2026 – April 2026",
    description:
      "Built a multi-language code template platform using Next.js and Node.js, with backend APIs powered by Prisma, PostgreSQL, JWT authentication, and Docker, plus OpenAI integration for AI-assisted debugging, error explanation, and code correction.",
    tags: [
      "Next.js",
      "Node.js",
      "TypeScript",
      "JavaScript",
      "Prisma",
      "PostgreSQL",
    ],
    github: "https://github.com/ericli/scriptorium",
    demo: "https://scriptorium-demo.vercel.app",
    gradient: "from-indigo-500/60 via-blue-600/40 to-violet-600/30",
  },
  {
    title: "University Community Application",
    period: "Oct 2024 – Dec 2024",
    description:
      "Built a Java Swing university community application featuring social, club, trading, food, lost-and-found, and restaurant recommendation modules.",
    tags: ["Java"],
    github: "https://github.com/ericli/university-community",
    demo: "https://github.com/ericli/university-community",
    gradient: "from-violet-500/60 via-purple-600/40 to-fuchsia-600/30",
  },
];

export const skillGroups = [
  {
    category: "Languages",
    skills: ["Python", "Java", "C/C++", "JavaScript/TypeScript", "SQL"],
  },
  {
    category: "Frameworks",
    skills: ["Spring Boot", "React", "Node.js", "Express", "Django/Flask", "Camunda"],
  },
  {
    category: "Tools",
    skills: [
      "AWS (EC2, S3, SQS)",
      "Git",
      "Docker",
      "Linux",
      "PostgreSQL",
      "CMake",
      "spaCy",
      "Unicorn Engine",
    ],
  },
];

export const navLinks = [
  { label: "About", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Projects", href: "#projects" },
  { label: "Skills", href: "#skills" },
  { label: "JobFind", href: "/jobfind/input" },
  { label: "Flights", href: "/flights" },
  { label: "Contact", href: "#contact" },
];
