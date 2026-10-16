# Question review sheet: python-foundation-programming-foundation-with-python

8 weeks. Mark each question: KEEP / FIX (say what) / REPLACE / COURSE-ONLY (add "scope": "course" in the JSON).

## Weekly plan

- **Week 1: Algorithms, first scripts, variables and strings**: What an algorithm is: ordering the steps to make tea or find the largest of three numbers | Installing Python, running a script from the editor and the terminal, and reading a first  | Indentation, comments, naming rules for variables and the print() function | Types int, float, str and bool; arithmetic operators, //, % and operator order | String indexing, slicing, common methods and f-string formatting | Number systems note: binary and hexadecimal written with bin(), hex() and int(text, 2)
- **Week 2: Input, conversion, comparisons and loops**: input() returns text: converting with int() and float(), and the TypeError when you forget | Booleans, comparison operators, and/or/not and the difference between = and == | for loops with range(): start, stop, step and counting how many times a loop runs | Running totals and counters: the accumulate pattern and where to initialise | while loops, sentinel values, break, continue and finding an infinite loop | Variables as named values: assignment, reusing a name, and what changes when a value is re
- **Week 3: Decisions with if, elif and else, and functions**: if, elif and else: why condition order matters and how only one branch runs | Reading a simple condition and tracing it with sample values, including boundary values | A comparison bug: using > where >= is needed, and how a boundary test exposes it | Defining functions: parameters, return values, default arguments and docstrings | Lists: creating, indexing, negative indexes, slicing and len()
- **Week 4: Lists, dictionaries and tuples in practice**: List methods append, insert, remove, pop, sort and sorted, and what changes in place | Looping over lists with enumerate() and filtering with a simple list comprehension | Dictionaries: keys and values, get() with a default, adding, updating and deleting | Counting and grouping with dictionaries (the running-total pattern again), and looping wit | Tuples and sets in brief, and choosing between list, dictionary, tuple and set | Sorting a list of dictionaries with sorted(key=...) to rank records, used in the lab
- **Week 5: Working with text and CSV files**: Opening files with with, modes r, w and a, and why closing matters | Reading line by line, strip(), split() and writing results to a new file | Paths with pathlib and the FileNotFoundError you get when the working folder is wrong | The csv module: reader, DictReader, writer and why open() uses newline='' | Cleaning messy text fields before use: strip(), lower(), replace() and split() on CSV valu | Functions and return values applied to files: a function that loads rows and returns a lis
- **Week 6: Errors, modules and writing tests**: Common exceptions, reading a traceback from the bottom line upward, and try, except, else  | import and from-import: math, random, datetime, json and collections.Counter, learning a l | Writing your own module and using if __name__ == '__main__' | A 30-minute demo: python -m venv, activating it, python -m pip install and python -m pip f | unittest basics: TestCase, assertEqual, assertRaises and running python -m unittest | Recap decision table: choose the right data structure for a given problem
- **Week 7: Debugging, reading a CSV safely and checking AI help**: Reading a CSV safely: missing columns, empty cells, non-numeric amounts and skipping with  | Debugging method: reproduce, read the traceback, isolate with print() and the editor debug | Common beginner bugs: off-by-one, changing a list while looping, wrong type, reused names | Choosing test cases: normal, boundary, empty and invalid inputs | Using an AI assistant to explain an error or review code, without sharing private data, an | Reading the portfolio project brief: requirements, inputs, outputs and a function list
- **Week 8: Portfolio project build, Git and demonstration**: A menu loop and separating input, processing and output functions | Saving and loading data between runs, with validation and clear error messages | Writing a technical README: purpose, venv set-up, how to run, sample session, tests and li | Git basics: init, add, commit with a meaningful message and reading git log | Presenting a five-minute demo and answering viva questions on design and testing | Verifying AI-written code: read it, run it, test it with your own inputs and compare with 

## Automatic warnings

- pf-s7 repeats the wording of pf-s3
- pf-c6 repeats the wording of pf-s3
- pf-c7 repeats the wording of pf-s3

## Questions

| Id | Level | Week | Course-only | Skill | Question | Correct answer | Your verdict |
|---|---|---|---|---|---|---|---|
| pf-c5 | college | 1 |  | Floor division and remainder | What does this line print? | 3 2 | |
| pf-c1 | college | 2 |  | Type conversion with input() | The user types 5 and then 7. What is printed? | 57 | |
| pf-c2 | college | 3 |  | Debug a comparison bug | This program should print 'Pass' for marks of 35 or more. What is wrong? | = assigns a value; a comparison needs >= (and the condition should be marks >= 35) | |
| pf-c3 | college | 3 |  | Functions and return values | Which statements about this function are correct? | It prints 118.0 when called with 100 / x holds None because the function has no return | |
| pf-c4 | college | 4 |  | Choose the right data structure | Match each need with the best Python structure. | Marks of 30 students in order = List; Price of each item looked up by its name = Dictionary; A fixed pair such as (latitude, longitude) = Tu | |
| pf-c6 | college | 4 |  | Update a dictionary | What does this program print? | 2 15 | |
| pf-c7 | college | 4 |  | sorted() versus list.sort() | What does this program print? | [3, 1, 2] [1, 2, 3] | |
| pf-c8 | college | 5 | yes | Order the steps of reading a CSV | Arrange the steps of a script that totals sales per product from a CSV file. | Open the file with with open(..., newline='') > Create a csv.DictReader for the file > Loop over the rows and convert qty to a number > Add  | |
| pf-p4 | professional | 2 |  | Order the logic of a running total | Order the steps of a program that totals daily sales until the user enters -1. | Set total to 0 > Read a sale amount > If the amount is -1, stop the loop > Add the amount to the total > Print the total after the loop | |
| pf-p5 | professional | 6 |  | Catch a specific exception | A script converts a typed value with int(text). Which handling is best? | try/except ValueError that shows "Enter a whole number" and asks again | |
| pf-p6 | professional | 6 |  | Write useful unittest checks | You test discount(amount), which gives 10% off above 500 and rejects negative amounts with ValueError. Which tests are valid? | assertEqual(discount(600), 60) / assertRaises(ValueError) when discount(-1) is called | |
| pf-p1 | professional | 7 |  | Handle a bad CSV row | Your script crashes on one row of a sales CSV that has a blank quantity. Which fix is best? | Wrap the conversion in try/except ValueError, report the bad row and continue | |
| pf-p2 | professional | 7 |  | Choose useful test cases | You wrote discount(amount) that gives 10% off for amounts above 500. Which test inputs are most useful? | 500, the boundary / 501, just above the boundary / 0 and a negative number | |
| pf-p3 | professional | 7 |  | Verify AI-written code | An AI assistant writes a function to find the average mark. How do you decide whether to trust it? | Run it on small inputs whose answers you know, including an empty list, and read the code | |
| pf-p7 | professional | 7 |  | Do not change a list while looping | A cleaning script should remove all negative amounts, but -2 is still in the result. Why? | Removing items during the loop shifts positions and skips the next item; build a new list | |
| pf-p8 | professional | 8 |  | Git commands for a project | Match each Git command with what it does. | git init = Creates a new repository in the folder; git add = Stages changes for the next commit; git commit -m = Saves a snapshot with a mes | |
| pf-s1 | school | 1 |  | Order the steps of an algorithm | Put the steps of making tea in the order of a good algorithm. | Boil water > Add tea powder > Add milk and sugar > Strain into a cup | |
| pf-s5 | school | 1 |  | Know the basic kinds of values | Match each Python value with the kind of data it is. | 7 = A whole number; 2.5 = A number with a decimal point; 'Hello' = Text; True = A yes-or-no value | |
| pf-s6 | school | 1 |  | Predict print output | What does this Python program print? | Hi Asha | |
| pf-s2 | school | 2 |  | Understand a variable | A variable in a program is most like which everyday thing? | A labelled box that holds a value you can change | |
| pf-s4 | school | 2 |  | Loop repetition count | How many times is 'Hello' printed? | 3 times | |
| pf-s8 | school | 2 |  | Order the steps of a small program | Put the steps of a program that adds two numbers in the correct order. | Ask for the first number > Ask for the second number > Add the two numbers > Show the sum | |
| pf-s3 | school | 3 |  | Reading a simple condition | What does this program print? | Half ticket | |
| pf-s7 | school | 3 |  | Read an item from a list | What does this program print? | 40 | |
