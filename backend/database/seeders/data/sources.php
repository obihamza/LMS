<?php

/*
 * Real teaching sources for the demo catalogue. The lectures belong to their publishers and play from YouTube.
 *
 * code => ['book' => [title, author], 'videos' => [YouTube id, original title, publisher, seconds] for each module, or null]
 */

return [
    'CS101' => ['book' => ['Think Python', 'Allen B. Downey'], 'videos' => [
        ['JP7ITIXGpHk', 'CS50P - Lecture 0 - Functions, Variables', 'CS50', 6338],
        ['_b6NgY_pMdw', 'CS50P - Lecture 1 - Conditionals', 'CS50', 3368],
        ['lGS6O47debI', 'Functions - CS50P Shorts', 'CS50', 380],
        ['9OeznAkyQz4', 'How to Use Lists in Python', 'Programming with Mosh', 1129],
    ]],
    'CS201' => ['book' => ['Introduction to Algorithms', 'Cormen, Leiserson, Rivest, Stein'], 'videos' => [
        ['P7frcB_-g4w', 'Recitation 1: Asymptotic Complexity, Peak Finding', 'MIT OpenCourseWare', 3230],
        ['wh4TS7RJDTA', 'CS50 2018 - Lecture 4 - Linked Lists', 'CS50', 655],
        ['aBR8SxPMbng', 'Stacks & Queues | Data Structures', 'Giraffe Academy', 614],
        ['9Jry5-82I68', 'Lecture 5: Binary Search Trees, BST Sort', 'MIT OpenCourseWare', 3160],
    ]],
    'CS220' => ['book' => ['Database System Concepts', 'Silberschatz, Korth, Sudarshan'], 'videos' => [
        ['xsg9BDiwiJE', 'Entity Relationship Diagram (ERD) Tutorial - Part 1', 'Lucid Software', 370],
        ['GFQaEYEc8_8', 'Learn Database Normalization - 1NF, 2NF, 3NF, 4NF, 5NF', 'Decomplexify', 1714],
        ['1RCMYG8RUSE', 'CS50x 2024 - Lecture 7 - SQL', 'CS50', 8045],
        ['pomxJOFVcQs', 'Relational Database ACID Transactions (Explained by Example)', 'Hussein Nasser', 2563],
    ]],
    'CS310' => ['book' => ['Computer Networking: A Top-Down Approach', 'Kurose, Ross'], 'videos' => [
        ['vv4y_uOneC0', 'OSI Model Explained | OSI Animation | Open System Interconnection Model | OSI 7 layers | TechTerms', 'TechTerms', 999],
        ['3QhU9jd03a0', 'Computer Networks: Crash Course Computer Science #28', 'CrashCourse', 740],
        ['AEaKrq3SpW8', 'The Internet: Crash Course Computer Science #29', 'CrashCourse', 718],
        ['bPVaOlJ6ln0', 'Cybersecurity: Crash Course Computer Science #31', 'CrashCourse', 750],
    ]],
    'SE210' => ['book' => ['Software Engineering', 'Ian Sommerville'], 'videos' => [
        null,
        ['bEqZvE7uUbo', 'Introduction to Agile Project Management', 'Project Management', 1757],
        null,
        ['O753uuutqH8', 'Software Engineering: Crash Course Computer Science #16', 'CrashCourse', 635],
    ]],
    'SE230' => ['book' => ['MDN Web Docs', 'Mozilla'], 'videos' => [
        ['ciz2UaifaNM', 'CS50x 2024 - Lecture 8 - HTML, CSS, JavaScript', 'CS50', 8969],
        ['SqcY0GlETPk', 'React Tutorial for Beginners', 'Programming with Mosh', 4804],
        ['lsMQRaeKNDk', 'What is a REST API?', 'IBM Technology', 552],
        ['ypNKKYUJE5o', 'JavaScript Security Vulnerabilities Tutorial  – With Code Examples', 'freeCodeCamp.org', 1505],
    ]],
    'SE340' => ['book' => ['The Mythical Man-Month', 'Frederick P. Brooks Jr.'], 'videos' => [
        ['PTYjp0poyps', 'Scope Management in Agile Projects | Exclusive Lesson', 'YouAccel', 443],
        ['SZh9e8XOy1Y', 'Introduction - Project Estimation -- Techniques, Challenges and Best Practices', 'TechGig', 368],
        ['PyBRcDZGNb8', 'Project Risk Evaluation | Software Project Management | CS Lectures by SKN | Decision Trees', 'CS Lectures by SKN', 2047],
        null,
    ]],
    'EE110' => ['book' => ['Fundamentals of Electric Circuits', 'Alexander, Sadiku'], 'videos' => [
        ['HsLLq6Rm5tU', 'Ohms Law Explained - The basics circuit theory', 'The Engineering Mindset', 600],
        null,
        ['g-wjP1otQWI', 'DC Resistors & Batteries: Crash Course Physics #29', 'CrashCourse', 648],
        ['Jveer7vhjGo', 'AC Circuits: Crash Course Physics #36', 'CrashCourse', 607],
    ]],
    'EE240' => ['book' => ['Digital Design', 'Mano, Ciletti'], 'videos' => [
        ['1GSjbWt0c9M', 'Representing Numbers and Letters with Binary: Crash Course Computer Science #4', 'CrashCourse', 646],
        ['gI-qXk7XojA', 'Boolean Logic & Logic Gates: Crash Course Computer Science #3', 'CrashCourse', 607],
        null,
        ['HZg7fNu-l24', 'Introduction to SR Flip Flop', 'Neso Academy', 503],
    ]],
    'CE120' => ['book' => ['Engineering Mechanics: Statics', 'R. C. Hibbeler'], 'videos' => [
        null,
        null,
        ['f867UdwGRtA', 'Engineering Statics: Equilibrium Equations in Three Dimensions, Support Forces and Moments', 'Ambar Mitra', 628],
        ['08ChRvOt9iI', 'Truss analysis by method of joints explained', 'Engineer4Free', 311],
    ]],
    'MG101' => ['book' => ['Principles of Management', 'OpenStax'], 'videos' => [
        ['bVEnVgcy8GY', 'Principles of management: P-O-L-C', 'Dr. Jessica Bagger | Management Skills', 888],
        null,
        ['lmyZMtPVodo', 'Why good leaders make you feel safe | Simon Sinek | TED', 'TED', 720],
        null,
    ]],
    'MG230' => ['book' => ['Principles of Marketing', 'Kotler, Armstrong'], 'videos' => [
        null,
        ['kocC8P7QKuA', 'Segmentation, Targeting, & Positioning or STP Framework by Phillip Kotler (Video Update 🎬)', 'Solve It Like A Marketer', 664],
        ['Mco8vBAwOmA', 'The 4 Ps of The Marketing Mix Simplified', 'Paxton Patterson Labs │ College & Career Ready', 167],
        null,
    ]],
    'AC101' => ['book' => ['Principles of Accounting, Volume 1: Financial Accounting', 'OpenStax'], 'videos' => [
        ['56xscQ4viWE', 'The ACCOUNTING EQUATION For BEGINNERS', 'Accounting Stuff', 298],
        ['VhwZ9t2b3Zk', 'ACCOUNTING BASICS: Debits and Credits Explained', 'Accounting Stuff', 344],
        null,
        ['yYX4bvQSqbo', 'ACCOUNTING BASICS: a Guide to (Almost) Everything', 'Accounting Stuff', 853],
    ]],
    'AC220' => ['book' => ['Principles of Accounting, Volume 2: Managerial Accounting', 'OpenStax'], 'videos' => [
        ['9dSVGsAmlKY', 'COMM 294 @ UBC Weekly Tutorial | Intro to Managerial Accounting Simplified | Wizeprep', 'Wizeprep', 7064],
        null,
        ['u3h3uHhOicM', 'Direct Materials, Labor, and Overhead - The Job Costing Framework', 'Finally Learn', 340],
        null,
    ]],
    'MA101' => ['book' => ['Calculus Volume 1', 'OpenStax'], 'videos' => [
        ['kfF40MiS7zA', 'Limits, L\'Hôpital\'s rule, and epsilon delta definitions | Chapter 7, Essence of calculus', '3Blue1Brown', 1107],
        ['9vKqVkMQHKk', 'The paradox of the derivative | Chapter 2, Essence of calculus', '3Blue1Brown', 1010],
        null,
        ['rfG8ce4nNh0', 'Integration and the fundamental theorem of calculus | Chapter 8, Essence of calculus', '3Blue1Brown', 1246],
    ]],
    'MA210' => ['book' => ['Introductory Statistics', 'OpenStax'], 'videos' => [
        ['kyjlxsLW1Is', 'Teach me STATISTICS in half an hour! Seriously.', 'zedstatistics', 2529],
        ['OyddY7DlV58', 'Probability Part 1: Rules and Patterns: Crash Course Statistics #13', 'CrashCourse', 721],
        ['rBjft49MAO8', 'The Normal Distribution: Crash Course Statistics #19', 'CrashCourse', 687],
        ['0oc49DyA3hU', 'Hypothesis Testing and The Null Hypothesis, Clearly Explained!!!', 'StatQuest with Josh Starmer', 881],
    ]],
    'EN101' => ['book' => ['Writing Guide with Handbook', 'OpenStax'], 'videos' => [
        null,
        null,
        ['JHwNMAlEavU', 'Paraphrasing and Summarizing - Key Skills for Academic Writing', '1st Class University', 374],
        null,
    ]],
    'EN210' => ['book' => ['Technical Communication', 'Mike Markel'], 'videos' => [
        ['3tQ82SdPZr4', 'Understanding Audience in Technical and Professional Writing', 'Megan Hall', 1876],
        ['-fwNRSSfiX4', 'Lecture 9a   Technical Report', 'Jerry Vandenberg\'s Lectures', 3222],
        null,
        ['XwDCulhn9e4', 'Editing for Audience Technical Writing', 'Megan Hall', 2113],
    ]],
];
