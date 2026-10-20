import type {Definition} from './lms-bank';

/** Curated review drafts aligned to the two published syllabuses, checked 15 October 2026. Keys remain server-side. */
export const syllabusWeeklyPapers: Record<string,{sourceWeeks:{n:number;title:string;theory:string[]}[];weeks:Definition[]}> = {
  "tally-prime-gst": {
    "sourceWeeks": [
      {
        "n": 1,
        "title": "Accounting basics",
        "theory": [
          "Business transactions and the accounting equation",
          "Assets, liabilities, capital, income and expenses",
          "Debit and credit rules and the golden rules in simple form",
          "Journal, ledger and trial balance"
        ]
      },
      {
        "n": 2,
        "title": "Company and ledger setup in TallyPrime",
        "theory": [
          "Creating a company, financial year and basic features",
          "Groups and ledgers: Sundry Debtors, Sundry Creditors, Bank, Cash, Sales, Purchases",
          "Naming standards and opening balances",
          "Backing up and restoring company data"
        ]
      },
      {
        "n": 3,
        "title": "Payment, receipt, contra and journal vouchers",
        "theory": [
          "Voucher types and when to use each",
          "Single-entry versus double-entry mode for payments",
          "Narration and bill references",
          "Cash book and bank book reports",
          "Correcting and cancelling vouchers properly"
        ]
      },
      {
        "n": 4,
        "title": "Sales and purchase vouchers and outstanding bills",
        "theory": [
          "Sales and purchase vouchers in item invoice and accounting invoice modes",
          "Party ledgers and bill-wise details",
          "Receivables and payables: outstanding and ageing reports",
          "Credit notes and debit notes for returns",
          "Trial balance reading and error hunting"
        ]
      },
      {
        "n": 5,
        "title": "GST in TallyPrime",
        "theory": [
          "What GST is: tax on supply with input credit, in simple terms",
          "CGST, SGST and IGST: when each applies",
          "GST ledgers, rates set up as examples and HSN/SAC fields",
          "Tax invoice parts and place of supply",
          "GST summary report and input credit set-off",
          "Compare invoice references, dates and tax values between purchase books and a synthetic GSTR-2B extract; separate data mismatches from eligibility decisions.",
          "Use a dated reference sheet; identify when to escalate a tax-treatment decision to the accounting reviewer."
        ]
      },
      {
        "n": 6,
        "title": "Inventory, godowns and stock reports",
        "theory": [
          "Stock groups, items and units of measure",
          "Opening stock and valuation: weighted average and FIFO in simple terms",
          "Purchase, sales and stock journal for adjustments",
          "Godowns, batches and stock summary",
          "Negative stock and how to avoid it"
        ]
      },
      {
        "n": 7,
        "title": "Bank reconciliation and vouchers review",
        "theory": [
          "Trace source documents to book entries and bank lines using amount, reference, party and date.",
          "Review exact and possible matches, partial receipts, duplicate postings and unexplained differences.",
          "Separate bank charges omitted from books from issued cheques that have not yet cleared.",
          "Import only a supported bank format; otherwise reconcile the supplied lines manually, and never recreate an existing voucher from an import."
        ]
      },
      {
        "n": 8,
        "title": "Financial reports and month-end Portfolio Project",
        "theory": [
          "Trial balance, profit and loss and balance sheet",
          "Reading ratios: gross profit and net profit percentage",
          "Month-end checklist",
          "Exporting reports to Excel and sharing securely",
          "Data privacy of customer and GSTIN details"
        ]
      }
    ],
    "weeks": [
      {
        "instructions": "Week 1: Accounting basics. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 1: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 1 — Accounting basics. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w1-q1",
            "q": "A trader has delivered goods and has an enforceable unpaid customer invoice. How is the customer receivable classified?",
            "ta": "Goods கொடுத்தும் customer invoice செலுத்தப்படவில்லை. அந்த receivable எந்த வகை?",
            "type": "choice",
            "options": [
              "Asset / சொத்து",
              "Expense / செலவு",
              "Liability / பொறுப்பு",
              "Income / வருமானம்"
            ],
            "answer": 0,
            "why": "A controlled resource or recoverable business balance is an asset. / நிறுவன வளம் அல்லது பெறவேண்டிய தொகை asset.",
            "bankRef": "TPGST-2026-0001"
          },
          {
            "id": "w1-q2",
            "q": "A supplier has delivered stock and the trader owes the invoiced amount. How is the supplier balance classified?",
            "ta": "Supplier stock கொடுத்தார்; trader invoice தொகை கொடுக்க வேண்டும். Balance எந்த வகை?",
            "type": "choice",
            "options": [
              "Liability / பொறுப்பு",
              "Asset / சொத்து",
              "Expense / செலவு",
              "Income / வருமானம்"
            ],
            "answer": 0,
            "why": "An amount owed to another party is a liability. / மற்றவருக்கு கொடுக்கவேண்டிய தொகை liability.",
            "bankRef": "TPGST-2026-0002"
          },
          {
            "id": "w1-q3",
            "q": "Consultancy work is completed and its fee has been earned, excluding GST. How is that fee classified?",
            "ta": "Consultancy பணி முடிந்தது; GST தவிர்ந்த fee சம்பாதிக்கப்பட்டது. Fee எந்த வகை?",
            "type": "choice",
            "options": [
              "Income / வருமானம்",
              "Asset / சொத்து",
              "Liability / பொறுப்பு",
              "Expense / செலவு"
            ],
            "answer": 0,
            "why": "Earned business consideration is income, excluding collected tax. / சம்பாதித்த வணிகத் தொகை income; வசூலித்த tax அல்ல.",
            "bankRef": "TPGST-2026-0003"
          },
          {
            "id": "w1-q4",
            "q": "A September service is completed, but cash arrives in October. Which accounting basis recognises the earned September fee in September?",
            "ta": "September service முடிந்தது; October-இல் cash வருகிறது. September fee-ஐ September-இல் பதிவு செய்யும் முறை எது?",
            "type": "choice",
            "options": [
              "Revenue expenditure / Revenue expenditure",
              "Capital expenditure / Capital expenditure",
              "Owner contribution / Owner contribution",
              "Accrual accounting / Accrual accounting"
            ],
            "answer": 3,
            "why": "Accrual recognises the earned or incurred event, not only cash movement. / பணம் மட்டுமல்ல; சம்பாதித்த அல்லது ஏற்பட்ட நிகழ்வு பதிவு செய்யப்படும்.",
            "bankRef": "TPGST-2026-0009"
          },
          {
            "id": "w1-q5",
            "q": "A new machine is acquired for several years of use and meets the asset recognition policy. Which expenditure classification fits?",
            "ta": "பல ஆண்டுகள் பயன்படுத்த புதிய machine வாங்கப்பட்டது; asset policy பொருந்துகிறது. எந்த வகை செலவு?",
            "type": "choice",
            "options": [
              "Revenue expenditure / Revenue expenditure",
              "Capital expenditure / Capital expenditure",
              "Owner contribution / Owner contribution",
              "Accrual accounting / Accrual accounting"
            ],
            "answer": 1,
            "why": "A resource benefiting future periods is assessed as a capital asset. / எதிர்கால பயன்பாட்டு வளம் capital asset ஆக மதிப்பிடப்படும்.",
            "bankRef": "TPGST-2026-0010"
          },
          {
            "id": "w1-practical",
            "q": "Starting with no balances, an owner introduces ₹50,000 cash. The business buys inventory for ₹5,000 on credit and pays ₹2,000 rent in cash. Ignore GST. Classify the accounts, write the three balanced journal entries and show the final accounting equation and trial balance totals.",
            "ta": "தொடக்க இருப்பு இல்லை. உரிமையாளர் ₹50,000 ரொக்கம் செலுத்துகிறார். நிறுவனம் ₹5,000 சரக்கைக் கடனில் வாங்கி ₹2,000 வாடகையை ரொக்கமாகச் செலுத்துகிறது. GST-ஐப் புறக்கணிக்கவும். கணக்குகளை வகைப்படுத்தி மூன்று சமநிலைப் பதிவுகளையும் இறுதிக் கணக்கியல் சமன்பாட்டையும் இருப்பாய்வு மொத்தங்களையும் எழுதவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: cash ₹48,000, inventory ₹5,000, payables ₹5,000, equity ₹48,000. Assets ₹53,000 = liabilities ₹5,000 + equity ₹48,000. Trial balance debits: cash 48,000 + inventory 5,000 + rent 2,000 = credits: capital 50,000 + payable 5,000 = ₹55,000. Award 0–2 each for classification, balanced entries, closing balances, equation, and independent total checks."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 1,
          "weekTitle": "Accounting basics",
          "curriculumVersion": "2",
          "topics": [
            "Business transactions and the accounting equation",
            "Assets, liabilities, capital, income and expenses",
            "Debit and credit rules and the golden rules in simple form",
            "Journal, ledger and trial balance"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0001",
            "TPGST-2026-0002",
            "TPGST-2026-0003",
            "TPGST-2026-0009",
            "TPGST-2026-0010"
          ]
        }
      },
      {
        "instructions": "Week 2: Company and ledger setup in TallyPrime. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 2: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 2 — Company and ledger setup in TallyPrime. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w2-q1",
            "q": "A newly created training company is recording transactions in the wrong year. Which setup should be checked first?",
            "ta": "புதிய training company தவறான ஆண்டில் transactions பதிவு செய்கிறது. முதலில் எந்த setup சோதனை?",
            "type": "choice",
            "options": [
              "Bill wise tracking / Bill-wise tracking",
              "Opening balance reconciliation / Opening balance சரிபார்ப்பு",
              "Financial period configuration / Financial period அமைப்பு",
              "Ledger group classification / Ledger group வகைப்படுத்தல்"
            ],
            "answer": 2,
            "why": "Reporting and voucher dates require the intended financial period. / Reporting-க்கு சரியான financial period தேவை.",
            "bankRef": "TPGST-2026-0049"
          },
          {
            "id": "w2-q2",
            "q": "A supplier ledger appears under income instead of payables. Which master setting needs correction?",
            "ta": "Supplier ledger income-இல் தெரிகிறது; payables-இல் இல்லை. எந்த master setting திருத்த வேண்டும்?",
            "type": "choice",
            "options": [
              "Ledger group classification / Ledger group வகைப்படுத்தல்",
              "Opening balance reconciliation / Opening balance சரிபார்ப்பு",
              "Bill wise tracking / Bill-wise tracking",
              "Financial period configuration / Financial period அமைப்பு"
            ],
            "answer": 0,
            "why": "The group affects presentation in financial reports. / Group financial report வகையை பாதிக்கும்.",
            "bankRef": "TPGST-2026-0050"
          },
          {
            "id": "w2-q3",
            "q": "A new company starts with balances from an approved opening balance sheet. What should be checked before posting the month?",
            "ta": "Approved opening balance sheet மூலம் company தொடங்குகிறது. மாதப் பதிவுக்கு முன் எந்த சோதனை தேவை?",
            "type": "choice",
            "options": [
              "Bill wise tracking / Bill-wise tracking",
              "Financial period configuration / Financial period அமைப்பு",
              "Opening balance reconciliation / Opening balance சரிபார்ப்பு",
              "Ledger group classification / Ledger group வகைப்படுத்தல்"
            ],
            "answer": 2,
            "why": "Opening ledgers must agree with the approved starting balances. / Opening ledgers அங்கீகரித்த balances-உடன் பொருந்த வேண்டும்.",
            "bankRef": "TPGST-2026-0051"
          },
          {
            "id": "w2-q4",
            "q": "A customer pays against several specific invoices, and invoice ageing is required. Which feature should be configured?",
            "ta": "Customer குறிப்பிட்ட invoices-க்கு payment செய்கிறார்; ageing வேண்டும். எந்த feature தேவை?",
            "type": "choice",
            "options": [
              "Bill wise tracking / Bill-wise tracking",
              "Ledger group classification / Ledger group வகைப்படுத்தல்",
              "Financial period configuration / Financial period அமைப்பு",
              "Opening balance reconciliation / Opening balance சரிபார்ப்பு"
            ],
            "answer": 0,
            "why": "Bill references support invoice-level allocation and ageing. / Bill references invoice allocation மற்றும் ageing-க்கு உதவும்.",
            "bankRef": "TPGST-2026-0052"
          },
          {
            "id": "w2-q5",
            "q": "A backup must be tested without risking the current company dataset. Which restoration approach fits?",
            "ta": "Current company-க்கு ஆபத்தில்லாமல் backup சோதிக்க வேண்டும். எந்த restore முறை?",
            "type": "choice",
            "options": [
              "Check the selected product and compliance need / Product மற்றும் compliance தேவையை பார்",
              "Inspect the edit history / Edit history-ஐ பார்",
              "Restrict the user role / User role-ஐ கட்டுப்படுத்து",
              "Restore to a separate test location / தனி test location-இல் restore செய்"
            ],
            "answer": 3,
            "why": "Separate restoration demonstrates recovery without overwriting working data. / தனி restore working data-ஐ overwrite செய்யாமல் மீட்பை காட்டும்.",
            "bankRef": "TPGST-2026-0371"
          },
          {
            "id": "w2-practical",
            "q": "In a separate fictional training company, use the financial year supplied by your trainer. Create Cash, Bank and Capital ledgers in suitable groups. Enter opening Cash ₹10,000, Bank ₹40,000 and Capital ₹50,000. Save a backup, restore it to a separate test location, and explain how you checked the restored company and balances.",
            "ta": "தனியான கற்பனைப் பயிற்சி நிறுவனத்தில் பயிற்றுநர் கொடுத்த நிதியாண்டைப் பயன்படுத்தவும். Cash, Bank, Capital பேரேடுகளைச் சரியான குழுக்களில் உருவாக்கவும். தொடக்க இருப்புகள்: ரொக்கம் ₹10,000, வங்கி ₹40,000, மூலதனம் ₹50,000. காப்புப்பிரதியை எடுத்து தனியான சோதனை இடத்தில் மீட்டெடுக்கவும். நிறுவனம் மற்றும் இருப்புகளை எவ்வாறு சரிபார்த்தீர்கள் என்பதை விளக்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: Cash in Cash-in-Hand, Bank in Bank Accounts, Capital in Capital Account; opening debits ₹50,000 = credit ₹50,000. Backup is restored separately, never over current data; verify company, year, ledger balances and reports. Award 0–2 each for period, ledger groups, balanced opening entries, backup evidence, and restore verification."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 2,
          "weekTitle": "Company and ledger setup in TallyPrime",
          "curriculumVersion": "2",
          "topics": [
            "Creating a company, financial year and basic features",
            "Groups and ledgers: Sundry Debtors, Sundry Creditors, Bank, Cash, Sales, Purchases",
            "Naming standards and opening balances",
            "Backing up and restoring company data"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0049",
            "TPGST-2026-0050",
            "TPGST-2026-0051",
            "TPGST-2026-0052",
            "TPGST-2026-0371"
          ]
        }
      },
      {
        "instructions": "Week 3: Payment, receipt, contra and journal vouchers. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 3: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 3 — Payment, receipt, contra and journal vouchers. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w3-q1",
            "q": "A customer settles a previously recorded sales invoice by bank transfer. Which voucher records the incoming payment?",
            "ta": "முன் பதிவு செய்த sales invoice-க்கு customer bank transfer செய்தார். வரவு பதிவு செய்யும் voucher எது?",
            "type": "choice",
            "options": [
              "Purchase voucher / Purchase voucher",
              "Payment voucher / Payment voucher",
              "Sales voucher / Sales voucher",
              "Receipt voucher / Receipt voucher"
            ],
            "answer": 3,
            "why": "Money received is recorded as a receipt and allocated appropriately. / வரவு பணம் Receipt ஆக பதிவு செய்யப்படும்.",
            "bankRef": "TPGST-2026-0067"
          },
          {
            "id": "w3-q2",
            "q": "The trader pays a supplier against a previously recorded bill. Which voucher records the outflow?",
            "ta": "முன் பதிவு செய்த supplier bill-க்கு பணம் செலுத்தினார். Outflow voucher எது?",
            "type": "choice",
            "options": [
              "Receipt voucher / Receipt voucher",
              "Sales voucher / Sales voucher",
              "Purchase voucher / Purchase voucher",
              "Payment voucher / Payment voucher"
            ],
            "answer": 3,
            "why": "Money paid is recorded as a payment to the relevant account. / செலுத்திய பணம் Payment ஆக பதிவு செய்யப்படும்.",
            "bankRef": "TPGST-2026-0068"
          },
          {
            "id": "w3-q3",
            "q": "Cash is deposited into the same business bank account. Which routine voucher records this internal transfer?",
            "ta": "Business cash அதே business bank-இல் deposit செய்யப்பட்டது. எந்த voucher சரி?",
            "type": "choice",
            "options": [
              "Journal voucher / Journal voucher",
              "Debit note / Debit note",
              "Contra voucher / Contra voucher",
              "Credit note / Credit note"
            ],
            "answer": 2,
            "why": "Transfers between the business cash and bank accounts use contra recording. / Business cash-bank இடமாற்றத்திற்கு Contra பயன்படும்.",
            "bankRef": "TPGST-2026-0069"
          },
          {
            "id": "w3-q4",
            "q": "The accountant recognises noncash depreciation for the month. Which voucher type normally supports this adjustment?",
            "ta": "மாதத்தின் noncash depreciation பதிவு செய்ய எந்த voucher பொதுவாக பயன்படும்?",
            "type": "choice",
            "options": [
              "Journal voucher / Journal voucher",
              "Contra voucher / Contra voucher",
              "Debit note / Debit note",
              "Credit note / Credit note"
            ],
            "answer": 0,
            "why": "Noncash accounting adjustments may use journal recording. / Cash இல்லாத adjustments-க்கு Journal பயன்படும்.",
            "bankRef": "TPGST-2026-0070"
          },
          {
            "id": "w3-q5",
            "q": "The approved invoice is ₹12,450 but the voucher was entered as ₹12,540. What should be corrected?",
            "ta": "Invoice ₹12,450; voucher ₹12,540. எதை திருத்த வேண்டும்?",
            "type": "choice",
            "options": [
              "Correct the ledger classification / Ledger classification-ஐ திருத்து",
              "Reverse the duplicate with an audit trail / Duplicate-ஐ audit trail உடன் reverse செய்",
              "Retain a timing difference / Timing difference-ஐ வைத்திரு",
              "Correct the documented amount / ஆதாரத்திற்கேற்ப தொகையை திருத்து"
            ],
            "answer": 3,
            "why": "The entry must agree with the supporting invoice amount. / Entry ஆதார invoice தொகையுடன் பொருந்த வேண்டும்.",
            "bankRef": "TPGST-2026-0083"
          },
          {
            "id": "w3-practical",
            "q": "Opening balances are Cash ₹10,000, Bank ₹20,000 and Equipment ₹10,000, funded by Capital ₹40,000. Record an additional owner contribution of ₹2,000 cash, a ₹1,000 bank payment for rent, a ₹3,000 withdrawal from bank into business cash, and ₹500 noncash equipment depreciation. Choose receipt, payment, contra and journal vouchers; add references and verify closing cash and bank.",
            "ta": "தொடக்க இருப்புகள்: ரொக்கம் ₹10,000, வங்கி ₹20,000, சாதனம் ₹10,000, மூலதனம் ₹40,000. உரிமையாளர் கூடுதலாக ₹2,000 ரொக்கம் செலுத்துகிறார்; வங்கியிலிருந்து ₹1,000 வாடகை செலுத்தப்படுகிறது; ₹3,000 வங்கியிலிருந்து நிறுவன ரொக்கத்திற்கு மாற்றப்படுகிறது; சாதனத் தேய்மானம் ₹500 பதிவிடப்படுகிறது. Receipt, Payment, Contra, Journal வகைகளைத் தேர்ந்து குறிப்புகளைச் சேர்த்து இறுதி ரொக்கம் மற்றும் வங்கி இருப்புகளைச் சரிபார்க்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: receipt for owner contribution; payment for rent; contra for bank-to-cash transfer; journal debits depreciation and credits equipment/accumulated depreciation. Cash ₹15,000; bank ₹16,000; net equipment ₹9,500; closing equity ₹40,500. Award 0–2 each for voucher choice, amount/ledger accuracy, references, cash/bank checks and documented correction practice."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 3,
          "weekTitle": "Payment, receipt, contra and journal vouchers",
          "curriculumVersion": "2",
          "topics": [
            "Voucher types and when to use each",
            "Single-entry versus double-entry mode for payments",
            "Narration and bill references",
            "Cash book and bank book reports",
            "Correcting and cancelling vouchers properly"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0067",
            "TPGST-2026-0068",
            "TPGST-2026-0069",
            "TPGST-2026-0070",
            "TPGST-2026-0083"
          ]
        }
      },
      {
        "instructions": "Week 4: Sales and purchase vouchers and outstanding bills. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 4: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 4 — Sales and purchase vouchers and outstanding bills. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w4-q1",
            "q": "A trader invoices goods delivered to a customer on credit. Which routine voucher records the invoice?",
            "ta": "Customer-க்கு credit-இல் goods விற்ற invoice-ஐ எந்த voucher பதிவு செய்யும்?",
            "type": "choice",
            "options": [
              "Sales voucher / Sales voucher",
              "Purchase voucher / Purchase voucher",
              "Receipt voucher / Receipt voucher",
              "Payment voucher / Payment voucher"
            ],
            "answer": 0,
            "why": "An invoice for goods or services sold belongs to sales recording. / விற்பனை invoice-க்கு Sales பதிவு தேவை.",
            "bankRef": "TPGST-2026-0065"
          },
          {
            "id": "w4-q2",
            "q": "A supplier provides a credit invoice for business stock received. Which routine voucher records that invoice?",
            "ta": "பெற்ற stock-க்கான supplier credit invoice-ஐ எந்த voucher பதிவு செய்யும்?",
            "type": "choice",
            "options": [
              "Payment voucher / Payment voucher",
              "Sales voucher / Sales voucher",
              "Receipt voucher / Receipt voucher",
              "Purchase voucher / Purchase voucher"
            ],
            "answer": 3,
            "why": "A supplier invoice records a business purchase. / Supplier purchase invoice-க்கு Purchase பதிவு தேவை.",
            "bankRef": "TPGST-2026-0066"
          },
          {
            "id": "w4-q3",
            "q": "A customer states that a receipt settles invoice S104. Which allocation should be used?",
            "ta": "Receipt invoice S104-க்கு என customer கூறுகிறார். எந்த allocation சரி?",
            "type": "choice",
            "options": [
              "Settlement against the existing bill / இருக்கும் bill-க்கு settlement",
              "Unallocated amount pending identification / அடையாளம் வரும்வரை unallocated தொகை",
              "Supplier advance asset / Supplier advance asset",
              "Customer advance liability / Customer advance liability"
            ],
            "answer": 0,
            "why": "Payment must reduce the correct outstanding reference. / Payment சரியான outstanding bill-ஐ குறைக்க வேண்டும்.",
            "bankRef": "TPGST-2026-0075"
          },
          {
            "id": "w4-q4",
            "q": "A manager needs customers whose recorded invoices are overdue. Which report is most directly useful?",
            "ta": "Recorded invoices overdue உள்ள customers வேண்டும். எந்த report பயன்படும்?",
            "type": "choice",
            "options": [
              "Bill allocation / Bill allocation",
              "Supplier ageing / Supplier ageing",
              "Party statement reconciliation / Party statement reconciliation",
              "Customer ageing / Customer ageing"
            ],
            "answer": 3,
            "why": "Ageing reviews customer amounts and overdue periods. / Customer balances மற்றும் overdue காலத்தை ageing காட்டும்.",
            "bankRef": "TPGST-2026-0241"
          },
          {
            "id": "w4-q5",
            "q": "Finance must plan payments against supplier bills approaching due dates. Which report is most useful?",
            "ta": "Due date வரும் supplier bills-க்கு payment திட்டம் வேண்டும். எந்த report சரி?",
            "type": "choice",
            "options": [
              "Bill allocation / Bill allocation",
              "Customer ageing / Customer ageing",
              "Supplier ageing / Supplier ageing",
              "Party statement reconciliation / Party statement reconciliation"
            ],
            "answer": 2,
            "why": "Payable ageing reviews supplier obligations and timing. / Supplier பொறுப்புகளும் காலமும் payable ageing-இல் தெரியும்.",
            "bankRef": "TPGST-2026-0242"
          },
          {
            "id": "w4-practical",
            "q": "Ignore GST and start with zero customer/supplier balances. Record credit sales invoice S01 ₹6,000 and customer receipt ₹2,000 against S01. Record purchase invoice P01 ₹4,500 and supplier payment ₹1,500 against P01. Record an authorised ₹1,000 sales return against S01. Show voucher choices, bill references and remaining customer and supplier balances.",
            "ta": "GST-ஐப் புறக்கணித்து வாடிக்கையாளர் மற்றும் சப்ளையர் தொடக்க இருப்புகளை பூஜ்ஜியமாகக் கொள்ளவும். S01 கடன் விற்பனை ₹6,000; அதற்கான வரவு ₹2,000. P01 கொள்முதல் ₹4,500; அதற்கான செலுத்தல் ₹1,500. S01-க்கு அங்கீகரிக்கப்பட்ட விற்பனைத் திருப்பம் ₹1,000. Voucher வகைகள், பில் குறிப்புகள் மற்றும் மீதமுள்ள வாடிக்கையாளர்/சப்ளையர் இருப்புகளை விளக்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: sales, receipt, purchase, payment and credit note for the sales return. Customer ₹6,000 − ₹2,000 − ₹1,000 = ₹3,000; supplier ₹4,500 − ₹1,500 = ₹3,000. Allocate settlements to S01/P01; do not create duplicate invoices. Award 0–2 each for invoice vouchers, bill allocations, credit note, balances and outstanding-report evidence."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 4,
          "weekTitle": "Sales and purchase vouchers and outstanding bills",
          "curriculumVersion": "2",
          "topics": [
            "Sales and purchase vouchers in item invoice and accounting invoice modes",
            "Party ledgers and bill-wise details",
            "Receivables and payables: outstanding and ageing reports",
            "Credit notes and debit notes for returns",
            "Trial balance reading and error hunting"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0065",
            "TPGST-2026-0066",
            "TPGST-2026-0075",
            "TPGST-2026-0241",
            "TPGST-2026-0242"
          ]
        }
      },
      {
        "instructions": "Week 5: GST in TallyPrime. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 5: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 5 — GST in TallyPrime. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w5-q1",
            "q": "For an ordinary taxable goods supply, the supplier location and legally determined place of supply are both Tamil Nadu. Which tax components normally apply?",
            "ta": "சாதாரண taxable goods supply-இல் supplier location மற்றும் சட்டப்படி place of supply இரண்டும் Tamil Nadu. எந்த tax components?",
            "type": "choice",
            "options": [
              "HSN / HSN",
              "IGST / IGST",
              "CGST and SGST / CGST மற்றும் SGST",
              "SAC / SAC"
            ],
            "answer": 2,
            "why": "Ordinary intrastate taxable supply in Tamil Nadu uses central and state tax components. / Tamil Nadu-இன் சாதாரண intrastate taxable supply-க்கு CGST மற்றும் SGST.",
            "bankRef": "TPGST-2026-0169"
          },
          {
            "id": "w5-q2",
            "q": "For an ordinary taxable supply, the supplier is in Tamil Nadu and the legally determined place of supply is Karnataka. Which tax component normally applies?",
            "ta": "சாதாரண taxable supply-இல் supplier Tamil Nadu; place of supply Karnataka. எந்த tax component?",
            "type": "choice",
            "options": [
              "SAC / SAC",
              "CGST and SGST / CGST மற்றும் SGST",
              "IGST / IGST",
              "HSN / HSN"
            ],
            "answer": 2,
            "why": "Ordinary interstate taxable supply uses the integrated tax component. / சாதாரண interstate taxable supply-க்கு IGST.",
            "bankRef": "TPGST-2026-0170"
          },
          {
            "id": "w5-q3",
            "q": "A taxable product must be classified for GST item reporting. Which code system identifies goods?",
            "ta": "GST reporting-க்கு taxable product வகை குறிக்க வேண்டும். Goods-க்கு எந்த code system?",
            "type": "choice",
            "options": [
              "CGST and SGST / CGST மற்றும் SGST",
              "IGST / IGST",
              "SAC / SAC",
              "HSN / HSN"
            ],
            "answer": 3,
            "why": "HSN classifies goods. / Goods வகைக்கு HSN பயன்படும்.",
            "bankRef": "TPGST-2026-0171"
          },
          {
            "id": "w5-q4",
            "q": "In this training example only, taxable value is ₹1,000 and the supplied GST rate is 18%. What is the total invoice amount, assuming no other charges or discounts?",
            "ta": "இந்தப் பயிற்சி உதாரணத்தில் மட்டும் வரிக்குட்பட்ட மதிப்பு ₹1,000; கொடுக்கப்பட்ட GST விகிதம் 18%. பிற கட்டணங்கள் அல்லது தள்ளுபடிகள் இல்லையெனில் இன்வாய்ஸ் மொத்தம் எவ்வளவு?",
            "type": "choice",
            "options": [
              "₹1,018 / ₹1,018",
              "₹1,180 / ₹1,180",
              "₹180 / ₹180",
              "₹820 / ₹820"
            ],
            "answer": 1,
            "why": "Given-rate calculation: ₹1,000 × 18% = ₹180 tax; invoice ₹1,180. The supplied rate is an exercise assumption, not a claim about a product’s current statutory rate. / கொடுக்கப்பட்ட விகிதத்தில் வரி ₹180; மொத்தம் ₹1,180. இது பயிற்சிக்கான கருதுகோள்; எந்தப் பொருளின் தற்போதைய சட்டபூர்வ வரிவிகிதத்தையும் குறிப்பிடவில்லை.",
            "bankRef": "authored-given-rate-invoice"
          },
          {
            "id": "w5-q5",
            "q": "A GST invoice already exists when its gross amount is received. How should the receipt be processed?",
            "ta": "GST invoice இருக்கும்போது gross payment வந்தது. Receipt-ஐ எவ்வாறு கையாள வேண்டும்?",
            "type": "choice",
            "options": [
              "Recognise stated ineligible tax in cost / கொடுத்த ineligible tax-ஐ cost-இல் சேர்க்கு",
              "Allocate the receipt to the invoice / Receipt-ஐ invoice-க்கு allocate செய்",
              "Record approved return adjustments / Approved return adjustments பதிவு செய்",
              "Record supply and tax correctly / Supply மற்றும் tax-ஐ சரியாக பதிவு செய்"
            ],
            "answer": 1,
            "why": "A settlement reduces the existing bill rather than creating another sale. / Settlement இருக்கும் bill-ஐ குறைக்கும்; புதிய sale அல்ல.",
            "bankRef": "TPGST-2026-0194"
          },
          {
            "id": "w5-practical",
            "q": "Training assumptions only: an ordinary intrastate taxable supply in Tamil Nadu has taxable value ₹1,000 and a supplied GST rate of 18%, split equally into CGST and SGST. A documented purchase has taxable value ₹500 at the same rate; assume its ₹90 tax is eligible input credit for this exercise. Show invoice components and a simple output-minus-input worksheet. Name the documents and exceptions you would check; do not file a return.",
            "ta": "பயிற்சிக்கான கருதுகோள்கள்: தமிழ்நாட்டுக்குள் உள்ள சாதாரண வரிக்குட்பட்ட வழங்கலின் மதிப்பு ₹1,000; கொடுக்கப்பட்ட GST விகிதம் 18%, CGST/SGST சமமாகப் பிரிக்கப்படுகிறது. ஆவணமுள்ள கொள்முதல் மதிப்பு ₹500; அதே வரிவிகிதம்; அதன் ₹90 வரியை இந்தப் பயிற்சிக்குத் தகுதியான உள்ளீட்டு வரியாகக் கொள்ளவும். இன்வாய்ஸ் கூறுகளையும் வெளியீட்டு வரி கழித்த உள்ளீட்டு வரிக் கணக்கையும் காட்டவும். சரிபார்க்கும் ஆவணங்கள் மற்றும் வேறுபாடுகளைக் குறிப்பிடவும்; வரி அறிக்கை தாக்கல் செய்ய வேண்டாம்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: sales CGST ₹90 + SGST ₹90; gross ₹1,180. Purchase CGST ₹45 + SGST ₹45; gross ₹590. Exercise output ₹180 − assumed eligible input ₹90 = ₹90 (₹45 each component). This is a supplied-assumption worksheet, not a statutory liability or blanket ITC entitlement. Award 0–2 each for tax split, invoice totals, conditional credit working, document checks and exception/escalation notes."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 5,
          "weekTitle": "GST in TallyPrime",
          "curriculumVersion": "2",
          "topics": [
            "What GST is: tax on supply with input credit, in simple terms",
            "CGST, SGST and IGST: when each applies",
            "GST ledgers, rates set up as examples and HSN/SAC fields",
            "Tax invoice parts and place of supply",
            "GST summary report and input credit set-off",
            "Compare invoice references, dates and tax values between purchase books and a synthetic GSTR-2B extract; separate data mismatches from eligibility decisions.",
            "Use a dated reference sheet; identify when to escalate a tax-treatment decision to the accounting reviewer."
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0169",
            "TPGST-2026-0170",
            "TPGST-2026-0171",
            "authored-given-rate-invoice",
            "TPGST-2026-0194"
          ]
        }
      },
      {
        "instructions": "Week 6: Inventory, godowns and stock reports. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 6: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 6 — Inventory, godowns and stock reports. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w6-q1",
            "q": "Two products have different quantities and selling prices and must be tracked independently. Which inventory identity is needed?",
            "ta": "இரு products-க்கு வேறு quantity மற்றும் price. தனியாக கண்காணிக்க எந்த identity தேவை?",
            "type": "choice",
            "options": [
              "Stock item / Stock item",
              "Stock group / Stock group",
              "Unit conversion / Unit conversion",
              "Batch tracking / Batch tracking"
            ],
            "answer": 0,
            "why": "An individual tracked product requires its own item identity. / தனியாக கண்காணிக்கும் product-க்கு item identity தேவை.",
            "bankRef": "TPGST-2026-0129"
          },
          {
            "id": "w6-q2",
            "q": "Several related stationery products should appear under one category. Which inventory structure helps?",
            "ta": "தொடர்புடைய stationery products ஒரே category-இல் வேண்டும். எந்த அமைப்பு உதவும்?",
            "type": "choice",
            "options": [
              "Stock item / Stock item",
              "Stock group / Stock group",
              "Batch tracking / Batch tracking",
              "Unit conversion / Unit conversion"
            ],
            "answer": 1,
            "why": "Grouping supports classification of related items. / தொடர்புடைய items-க்கு group பயன்படும்.",
            "bankRef": "TPGST-2026-0130"
          },
          {
            "id": "w6-q3",
            "q": "An item is bought in cartons and sold in individual units. Which quantity setup is necessary?",
            "ta": "Cartons-இல் வாங்கி தனி units-இல் விற்கிறார்கள். எந்த quantity setup தேவை?",
            "type": "choice",
            "options": [
              "Batch tracking / Batch tracking",
              "Unit conversion / Unit conversion",
              "Stock group / Stock group",
              "Stock item / Stock item"
            ],
            "answer": 1,
            "why": "Different purchase and sale units require an agreed conversion. / வாங்கும் மற்றும் விற்கும் units வேறெனில் conversion தேவை.",
            "bankRef": "TPGST-2026-0131"
          },
          {
            "id": "w6-q4",
            "q": "The accountant wants closing quantity and stock value for every product. Which report supports the review?",
            "ta": "ஒவ்வொரு product-க்கும் closing quantity மற்றும் value வேண்டும். எந்த report உதவும்?",
            "type": "choice",
            "options": [
              "Returns linked to original supply / அசல் supply-உடன் returns இணைப்பு",
              "Stock summary by item / Item stock summary",
              "Supporting adjustment approval / Adjustment approval ஆதாரம்",
              "Order versus receipt reconciliation / Order மற்றும் receipt ஒப்பீடு"
            ],
            "answer": 1,
            "why": "Item-wise quantity and valuation are reviewed through stock reports. / Item quantity மற்றும் value stock reports-இல் review செய்யலாம்.",
            "bankRef": "TPGST-2026-0133"
          },
          {
            "id": "w6-q5",
            "q": "Opening stock is 100 units. Purchases are 60, sales 80, approved customer returns 5 and supplier returns 8. A verified physical count is 75. Every unit is valued at the supplied ₹500 cost and no other movement exists.\nWhat is the book closing quantity before count adjustment? Use the stated assumptions. Round the final result to two decimals.",
            "ta": "Opening 100 units; purchases 60; sales 80; customer return 5; supplier return 8; physical count 75. ஒரு unit cost ₹500; வேறு movement இல்லை.\nCount முன் book closing quantity எவ்வளவு? கொடுக்கப்பட்ட நிபந்தனைகளைப் பயன்படுத்தவும். இறுதி விடையை இரண்டு தசம இடங்களுக்கு கணக்கிடவும்.",
            "type": "choice",
            "options": [
              "77.00 units / 77.00 அலகுகள்",
              "80.00 units / 80.00 அலகுகள்",
              "93.00 units / 93.00 அலகுகள்",
              "67.00 units / 67.00 அலகுகள்"
            ],
            "answer": 0,
            "why": "Book closing quantity before count adjustment: 100+60-80+5-8 = 77.00 units. All rates and allocation rules used are supplied exercise assumptions. / Count முன் book closing quantity: 100+60-80+5-8 = 77.00 units. விகிதங்கள் மற்றும் பகிர்வு விதிகள் பயிற்சிக்கான கொடுக்கப்பட்ட நிபந்தனைகள்.",
            "bankRef": "TPGST-2026-0137"
          },
          {
            "id": "w6-practical",
            "q": "Create one fictional stock item measured in pieces. Opening stock is 20 pieces at ₹100 each; purchase 10 pieces at ₹100 and sell 8. Ignore GST and use the supplied ₹100 unit valuation throughout. Transfer 5 of the remaining pieces from Main godown to Training godown. Show quantities by location, company-wide closing quantity/value, and one check that prevents negative or duplicate stock.",
            "ta": "ஒரு கற்பனை சரக்குப் பொருளை எண்ணிக்கை அலகில் உருவாக்கவும். தொடக்க இருப்பு 20; ஒன்றின் விலை ₹100. மேலும் 10 வாங்கி 8 விற்கவும். GST-ஐப் புறக்கணித்து எல்லா மதிப்பீட்டிற்கும் ₹100 பயன்படுத்தவும். மீதமுள்ளவற்றில் 5-ஐ Main கிடங்கிலிருந்து Training கிடங்கிற்கு மாற்றவும். கிடங்கு வாரியான இருப்பு, மொத்த இறுதி எண்ணிக்கை/மதிப்பு மற்றும் எதிர்மறை அல்லது இரட்டைப் பதிவைத் தடுக்கும் சரிபார்ப்பைக் காட்டவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: company closing quantity 20 + 10 − 8 = 22; value ₹2,200. After transfer: Main 17, Training 5; transfer does not create another purchase or alter company total. Award 0–2 each for item/unit, quantity entries, location transfer, quantity/value checks and duplicate/negative-stock control."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 6,
          "weekTitle": "Inventory, godowns and stock reports",
          "curriculumVersion": "2",
          "topics": [
            "Stock groups, items and units of measure",
            "Opening stock and valuation: weighted average and FIFO in simple terms",
            "Purchase, sales and stock journal for adjustments",
            "Godowns, batches and stock summary",
            "Negative stock and how to avoid it"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0129",
            "TPGST-2026-0130",
            "TPGST-2026-0131",
            "TPGST-2026-0133",
            "TPGST-2026-0137"
          ]
        }
      },
      {
        "instructions": "Week 7: Bank reconciliation and vouchers review. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 7: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 7 — Bank reconciliation and vouchers review. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w7-q1",
            "q": "A bank debit exactly matches an already recorded supplier payment and reference. What should the accountant do?",
            "ta": "Bank debit ஏற்கெனவே supplier payment reference-உடன் பொருந்துகிறது. என்ன செய்ய வேண்டும்?",
            "type": "choice",
            "options": [
              "Match to the existing book voucher / இருக்கும் book voucher-உடன் match செய்",
              "Record the documented missing book entry / Books-இல் இல்லாத ஆதார entry-ஐ பதிவு செய்",
              "Retain the documented timing difference / ஆதார timing difference-ஐ வைத்திரு",
              "Investigate the bank-side error / Bank பிழையை விசாரி"
            ],
            "answer": 0,
            "why": "A recorded transaction should be matched, not posted again. / பதிவு செய்த transaction-ஐ மீண்டும் பதிவு செய்யக் கூடாது.",
            "bankRef": "TPGST-2026-0233"
          },
          {
            "id": "w7-q2",
            "q": "A valid bank charge appears on the statement but is absent from books. What action fits after verification?",
            "ta": "உண்மையான bank charge statement-இல்; books-இல் இல்லை. சோதனை பின் என்ன செயல்?",
            "type": "choice",
            "options": [
              "Match to the existing book voucher / இருக்கும் book voucher-உடன் match செய்",
              "Investigate the bank-side error / Bank பிழையை விசாரி",
              "Retain the documented timing difference / ஆதார timing difference-ஐ வைத்திரு",
              "Record the documented missing book entry / Books-இல் இல்லாத ஆதார entry-ஐ பதிவு செய்"
            ],
            "answer": 3,
            "why": "A genuine bank-only charge needs an authorised book entry. / உண்மையான bank charge books-இல் சேர்க்கப்பட வேண்டும்.",
            "bankRef": "TPGST-2026-0234"
          },
          {
            "id": "w7-q3",
            "q": "A valid issued cheque is in books and remains uncleared at period-end. What reconciliation action fits?",
            "ta": "Issued cheque books-இல் சரி; period-end-இல் clear ஆகவில்லை. Reconciliation செயல் என்ன?",
            "type": "choice",
            "options": [
              "Match to the existing book voucher / இருக்கும் book voucher-உடன் match செய்",
              "Record the documented missing book entry / Books-இல் இல்லாத ஆதார entry-ஐ பதிவு செய்",
              "Retain the documented timing difference / ஆதார timing difference-ஐ வைத்திரு",
              "Investigate the bank-side error / Bank பிழையை விசாரி"
            ],
            "answer": 2,
            "why": "A valid uncleared cheque is a timing item, not a new expense. / சரியான uncleared cheque புதிய expense அல்ல.",
            "bankRef": "TPGST-2026-0235"
          },
          {
            "id": "w7-q4",
            "q": "The bank confirms a debit belongs to another account and will correct it. What should the accountant do with this bank error?",
            "ta": "Bank debit வேறு account-க்கு என bank உறுதி செய்தது. இந்த பிழைக்கு என்ன செய்ய வேண்டும்?",
            "type": "choice",
            "options": [
              "Retain the documented timing difference / ஆதார timing difference-ஐ வைத்திரு",
              "Match to the existing book voucher / இருக்கும் book voucher-உடன் match செய்",
              "Record the documented missing book entry / Books-இல் இல்லாத ஆதார entry-ஐ பதிவு செய்",
              "Investigate the bank-side error / Bank பிழையை விசாரி"
            ],
            "answer": 3,
            "why": "An erroneous bank debit needs investigation with the bank. / தவறான bank debit-க்கு bank விசாரணை தேவை.",
            "bankRef": "TPGST-2026-0236"
          },
          {
            "id": "w7-q5",
            "q": "Two supplier payments have the same amount but different references. What must be checked before matching the bank debit?",
            "ta": "இரு payments amount ஒன்றே; references வேறு. Bank match முன் எதைச் சரிபார்க்க வேண்டும்?",
            "type": "choice",
            "options": [
              "Verify reference and transaction identity / Reference மற்றும் transaction identity-ஐச் சரிபார்",
              "Review partial or consolidated matches / Partial அல்லது consolidated match-ஐ review செய்",
              "Check statement period and opening data / Statement period மற்றும் opening data-ஐ பார்",
              "Unlink an incorrect match / தவறான match-ஐ unlink செய்"
            ],
            "answer": 0,
            "why": "The same amount alone does not establish a match. / Amount மட்டும் match ஆதாரம் அல்ல.",
            "bankRef": "TPGST-2026-0237"
          },
          {
            "id": "w7-practical",
            "q": "At month end, the uncorrected book bank balance is ₹25,000 and the statement balance is ₹26,400. Verified evidence shows a ₹100 bank charge missing from books, a customer receipt of ₹500 posted twice in books, and a valid issued cheque of ₹2,000 not yet cleared. Show only the necessary book corrections, corrected book balance and reconciliation bridge. Do not invent a balancing entry.",
            "ta": "மாத இறுதியில் திருத்தப்படாத புத்தக வங்கி இருப்பு ₹25,000; வங்கி அறிக்கை இருப்பு ₹26,400. ஆதாரங்கள்: புத்தகத்தில் விடுபட்ட வங்கிக் கட்டணம் ₹100; வாடிக்கையாளர் வரவு ₹500 இருமுறை பதிவிடப்பட்டுள்ளது; வழங்கப்பட்ட செல்லுபடியான ₹2,000 காசோலை இன்னும் வசூலாகவில்லை. தேவையான புத்தகத் திருத்தங்கள், திருத்திய இருப்பு மற்றும் ஒப்புமையைக் காட்டவும். சமப்படுத்துவதற்காகக் கற்பனைப் பதிவு உருவாக்க வேண்டாம்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: record supported bank charge −₹100; reverse duplicate receipt −₹500 with reference/reason; corrected books ₹24,400. Add uncleared issued cheque ₹2,000 to bridge to statement ₹26,400; retain as a timing item, not a second expense. Award 0–2 each for evidence classification, charge entry, duplicate reversal, arithmetic bridge and audit trail/follow-up."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 7,
          "weekTitle": "Bank reconciliation and vouchers review",
          "curriculumVersion": "2",
          "topics": [
            "Trace source documents to book entries and bank lines using amount, reference, party and date.",
            "Review exact and possible matches, partial receipts, duplicate postings and unexplained differences.",
            "Separate bank charges omitted from books from issued cheques that have not yet cleared.",
            "Import only a supported bank format; otherwise reconcile the supplied lines manually, and never recreate an existing voucher from an import."
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0233",
            "TPGST-2026-0234",
            "TPGST-2026-0235",
            "TPGST-2026-0236",
            "TPGST-2026-0237"
          ]
        }
      },
      {
        "instructions": "Week 8: Financial reports and month-end Portfolio Project. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 8: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 8 — Financial reports and month-end Portfolio Project. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w8-q1",
            "q": "The accountant needs the list of ledger debit and credit balances before preparing statements. Which report fits?",
            "ta": "Statements முன் ledger debit-credit balances பட்டியல் வேண்டும். எந்த report?",
            "type": "choice",
            "options": [
              "Cash or bank book / Cash அல்லது bank book",
              "Balance sheet / Balance sheet",
              "Trial balance / Trial balance",
              "Profit and loss / Profit and loss"
            ],
            "answer": 2,
            "why": "The trial balance lists account balances and debit-credit totals. / Account balances மற்றும் debit-credit totals trial balance-இல்.",
            "bankRef": "TPGST-2026-0337"
          },
          {
            "id": "w8-q2",
            "q": "Management asks whether the month earned a profit after expenses. Which report is relevant?",
            "ta": "Expenses பின் மாதம் profit ஈட்டியதா என management கேட்கிறது. எந்த report?",
            "type": "choice",
            "options": [
              "Balance sheet / Balance sheet",
              "Profit and loss / Profit and loss",
              "Cash or bank book / Cash அல்லது bank book",
              "Trial balance / Trial balance"
            ],
            "answer": 1,
            "why": "Profit and loss reports period income and expenses. / கால income மற்றும் expenses profit and loss-இல்.",
            "bankRef": "TPGST-2026-0338"
          },
          {
            "id": "w8-q3",
            "q": "The owner needs assets and obligations as at 30 September. Which report fits?",
            "ta": "30 September assets மற்றும் obligations வேண்டும். எந்த report?",
            "type": "choice",
            "options": [
              "Trial balance / Trial balance",
              "Balance sheet / Balance sheet",
              "Cash or bank book / Cash அல்லது bank book",
              "Profit and loss / Profit and loss"
            ],
            "answer": 1,
            "why": "The balance sheet reports assets, liabilities and equity at a date. / ஒரு தேதியில் assets liabilities equity balance sheet-இல்.",
            "bankRef": "TPGST-2026-0339"
          },
          {
            "id": "w8-q4",
            "q": "A trainee can alter sensitive masters although only voucher entry is intended. Which security control needs revision?",
            "ta": "Trainee voucher மட்டும் செய்ய வேண்டும்; sensitive masters மாற்ற முடிகிறது. எந்த security control திருத்தம்?",
            "type": "choice",
            "options": [
              "Inspect the edit history / Edit history-ஐ பார்",
              "Check the selected product and compliance need / Product மற்றும் compliance தேவையை பார்",
              "Restrict the user role / User role-ஐ கட்டுப்படுத்து",
              "Restore to a separate test location / தனி test location-இல் restore செய்"
            ],
            "answer": 2,
            "why": "Access should match the intended duties. / Access பணி வரம்பிற்கு ஏற்ப வேண்டும்.",
            "bankRef": "TPGST-2026-0370"
          },
          {
            "id": "w8-q5",
            "q": "The Portfolio Project has a balanced trial balance but an unexplained statement difference. Which completion step is missing?",
            "ta": "Portfolio Project trial balance சமம்; bank statement வேறுபாடு விளக்கமில்லை. எந்த பணி குறைகிறது?",
            "type": "choice",
            "options": [
              "Verify backup restoration / Backup restore-ஐ உறுதி செய்",
              "Reconcile GST workings to books / GST workings books-க்கு பொருந்தட்டும்",
              "Reconcile bank and books / Bank மற்றும் books-ஐ reconcile செய்",
              "Reconcile stock movements / Stock movements-ஐ reconcile செய்"
            ],
            "answer": 2,
            "why": "Bank differences require explanation before close. / Close முன் bank வேறுபாட்டிற்கு விளக்கம் தேவை.",
            "bankRef": "TPGST-2026-0377"
          },
          {
            "id": "w8-practical",
            "q": "For a fictional cash-only service business, opening Cash and Capital are ₹50,000 each. During the month it earns and receives ₹20,000 service income and pays ₹12,000 operating expenses. Ignore GST, depreciation and other balances. Prepare/check a trial balance, profit and loss summary, balance sheet and net profit percentage. Describe a secure report handover and tested backup.",
            "ta": "கற்பனை ரொக்கச் சேவை நிறுவனத்தின் தொடக்க ரொக்கம் மற்றும் மூலதனம் தலா ₹50,000. மாதத்தில் சம்பாதித்துப் பெற்ற சேவை வருமானம் ₹20,000; செலுத்திய செயல்பாட்டுச் செலவு ₹12,000. GST, தேய்மானம் மற்றும் பிற இருப்புகளைப் புறக்கணிக்கவும். இருப்பாய்வு, இலாப நட்டச் சுருக்கம், இருப்புநிலை மற்றும் நிகர இலாப சதவீதத்தைத் தயாரித்து சரிபார்க்கவும். பாதுகாப்பான அறிக்கை ஒப்படைப்பு மற்றும் சோதித்த காப்புப்பிரதியை விளக்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: closing cash ₹58,000; profit ₹8,000; net profit margin ₹8,000/₹20,000 × 100 = 40%; closing equity ₹58,000. Trial-balance debit cash 58,000 + expenses 12,000 = credit capital 50,000 + income 20,000 = ₹70,000. Award 0–2 each for trial balance, P&L, balance sheet, ratio/cross-checks and secure handover/restore evidence."
          }
        ],
        "alignment": {
          "courseId": "tally-prime-gst",
          "week": 8,
          "weekTitle": "Financial reports and month-end Portfolio Project",
          "curriculumVersion": "2",
          "topics": [
            "Trial balance, profit and loss and balance sheet",
            "Reading ratios: gross profit and net profit percentage",
            "Month-end checklist",
            "Exporting reports to Excel and sharing securely",
            "Data privacy of customer and GSTIN details"
          ],
          "sourceQuestionIds": [
            "TPGST-2026-0337",
            "TPGST-2026-0338",
            "TPGST-2026-0339",
            "TPGST-2026-0370",
            "TPGST-2026-0377"
          ]
        }
      }
    ]
  },
  "computer-basics": {
    "sourceWeeks": [
      {
        "n": 1,
        "title": "C01 Computer hardware and everyday use · C02 Windows and file management",
        "theory": [
          "C01 Computer hardware and everyday use: 4 hours (theory 2, practical 2).",
          "Computers, smartphones and common office devices; input, processing, output and storage; CPU, RAM and SSD at a user level; operating systems and applications; ports, peripherals, storage units and licensed software.",
          "Discuss computer generations briefly as background.",
          "C02 Windows and file management: 6 hours (theory 2, practical 4).",
          "Use Windows 11, the desktop, Start menu, task switching and settings.",
          "Create folders, use meaningful names and extensions, search files, copy and move safely, compress folders, use the Recycle Bin, and distinguish local storage from synced cloud folders.",
          "Use zoom, text size and accessibility tools."
        ]
      },
      {
        "n": 2,
        "title": "C03 Internet browsing and reliable search · C04 Email cloud storage and collaboration",
        "theory": [
          "C03 Internet browsing and reliable search: 4 hours (theory 1, practical 3).",
          "Browsers, tabs, URLs, domains, downloads, bookmarks, Wi-Fi and mobile hotspots.",
          "Search with precise terms and compare results.",
          "Check the publisher, date and original source; recognise advertisements, fake downloads and unreliable answers.",
          "Understand that HTTPS alone does not prove a website is genuine.",
          "C04 Email cloud storage and collaboration: 6 hours (theory 2, practical 4).",
          "Write a clear subject and professional email; use To, Cc and Bcc; manage attachments and signatures.",
          "Use Drive or OneDrive, view and edit permissions, version history, shared documents, online forms, calendar invitations and meeting controls.",
          "Explain sync versus backup and shared-account risks."
        ]
      },
      {
        "n": 3,
        "title": "C05 Word processing and business documents",
        "theory": [
          "C05 Word processing and business documents: 8 hours (theory 2, practical 6).",
          "Use Word or an equivalent word processor to create, save and edit documents.",
          "Apply headings, paragraph spacing, page settings, tables, lists, images, spelling checks, headers, footers and page numbers.",
          "Use comments and track changes at an introductory level.",
          "Export to PDF and check print layout."
        ]
      },
      {
        "n": 4,
        "title": "C06 Spreadsheet essentials for office work",
        "theory": [
          "C06 Spreadsheet essentials for office work: 12 hours (theory 4, practical 8).",
          "Use Excel cells, rows, columns, worksheets, number formats and tables.",
          "Enter dates and identifiers correctly; preserve leading zeros.",
          "Apply arithmetic, relative and absolute references, SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, IF, SUMIF and COUNTIF.",
          "Sort, filter, validate input, highlight exceptions, chart totals and set print areas."
        ]
      },
      {
        "n": 5,
        "title": "C07 Presentations and visual communication · C08 Digital services and payment awareness · C09 Cyber safety and personal data protection",
        "theory": [
          "C07 Presentations and visual communication: 4 hours (theory 1, practical 3).",
          "Create a short presentation using PowerPoint or Slides.",
          "Choose a readable layout, contrast, font size and image source.",
          "Use simple charts, speaker notes and restrained transitions.",
          "Export a PDF and practise presenting a result clearly.",
          "C08 Digital services and payment awareness: 4 hours (theory 2, practical 2).",
          "Understand online forms, uploads, DigiLocker and other government-service workflows, e-commerce receipts, QR codes, UPI and digital payment records.",
          "Explain OTP and PIN confidentiality, fake payment screenshots, collect requests and refund scams.",
          "Use fictional information and demonstration transactions.",
          "C09 Cyber safety and personal data protection: 4 hours (theory 2, practical 2).",
          "Use unique passwords, a password manager concept, multifactor authentication, device locking and updates.",
          "Recognise phishing, suspicious attachments, impersonation and remote-access scams.",
          "Explain least-necessary sharing, privacy settings, backups and the initial response to a suspected compromise."
        ]
      },
      {
        "n": 6,
        "title": "C10 Responsible AI for everyday work · C11 Basic troubleshooting and equipment care · C12 Office work portfolio project and final assessment",
        "theory": [
          "C10 Responsible AI for everyday work: 4 hours (theory 2, practical 2).",
          "Explain generative AI and its limits in simple terms.",
          "Give context, a clear task and a required format.",
          "Use AI to draft an email, simplify instructions or explain an Excel formula.",
          "Check facts, calculations, tone and sources.",
          "Keep personal and business-sensitive information out of public prompts.",
          "C11 Basic troubleshooting and equipment care: 2 hours (theory 1, practical 1).",
          "Check power, cables, storage space, network status and print queues.",
          "Restart safely, recognise update prompts and collect a useful error description.",
          "Know when to escalate rather than install unknown tools.",
          "Practise safe USB use, comfortable posture and shared-computer logout.",
          "C12 Office work portfolio project and final assessment: 2 hours (theory 0, practical 2).",
          "Combine file management, documents, spreadsheets, communication and source checking in one independent office assignment.",
          "Apply the safety habits practised throughout the course."
        ]
      }
    ],
    "weeks": [
      {
        "instructions": "Week 1: C01 Computer hardware and everyday use · C02 Windows and file management. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 1: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 1 — C01 Computer hardware and everyday use · C02 Windows and file management. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w1-q1",
            "q": "A PC slows when several large applications are open, although free storage is sufficient. Which component primarily holds their active working data?",
            "ta": "பல பெரிய செயலிகளைத் திறந்தால் PC மெதுவாகிறது; சேமிப்பிடம் போதுமானது. செயலிகளின் வேலைத் தரவை எந்த பகுதி வைத்திருக்கும்?",
            "type": "choice",
            "options": [
              "CPU / CPU",
              "RAM / RAM",
              "Scanner / ஸ்கேனர்",
              "SSD / SSD"
            ],
            "answer": 1,
            "why": "Working memory supports several active applications. / பல செயலிகள் ஒரே நேரத்தில் இயங்க RAM உதவும்.",
            "bankRef": "CBAS-2026-0001"
          },
          {
            "id": "w1-q2",
            "q": "An employee needs files to remain available after a normal shutdown. Which component stores those saved files?",
            "ta": "PC-ஐ அணைத்த பின்னரும் கோப்புகள் இருக்க வேண்டும். அவற்றை எந்த பகுதி சேமிக்கும்?",
            "type": "choice",
            "options": [
              "CPU / CPU",
              "Scanner / ஸ்கேனர்",
              "RAM / RAM",
              "SSD / SSD"
            ],
            "answer": 3,
            "why": "Persistent storage holds saved files and applications. / சேமித்த கோப்புகள் SSD-இல் இருக்கும்.",
            "bankRef": "CBAS-2026-0002"
          },
          {
            "id": "w1-q3",
            "q": "Keep the original report in Finance and place another copy in Training. Which operation is appropriate?",
            "ta": "அசல் report Finance folder-இல் இருக்கட்டும்; மற்றொரு நகல் Training-க்கு வேண்டும். எந்த செயல் சரி?",
            "type": "choice",
            "options": [
              "Copy / நகலெடு",
              "Compress / சுருக்கு",
              "Rename / பெயர் மாற்று",
              "Move / இடமாற்று"
            ],
            "answer": 0,
            "why": "Copy retains the original and creates another instance. / Copy செய்தால் அசல் கோப்பு இருக்கும்.",
            "bankRef": "CBAS-2026-0017"
          },
          {
            "id": "w1-q4",
            "q": "A completed report should leave Drafts and exist only in Final. Which file operation matches this requirement?",
            "ta": "முடிந்த report Drafts-இல் இல்லாமல் Final-இல் மட்டும் இருக்க வேண்டும். எந்த செயல் சரி?",
            "type": "choice",
            "options": [
              "Copy / நகலெடு",
              "Compress / சுருக்கு",
              "Move / இடமாற்று",
              "Rename / பெயர் மாற்று"
            ],
            "answer": 2,
            "why": "Move changes the file location rather than retaining both copies. / Move கோப்பின் இடத்தை மாற்றும்.",
            "bankRef": "CBAS-2026-0018"
          },
          {
            "id": "w1-q5",
            "q": "The report is correct, but its name is report1.docx rather than the approved naming convention. Which operation is needed?",
            "ta": "Report சரியாக உள்ளது; பெயர் மட்டும் report1.docx. ஒப்புக்கொண்ட பெயராக மாற்ற எந்த செயல் தேவை?",
            "type": "choice",
            "options": [
              "Rename / பெயர் மாற்று",
              "Copy / நகலெடு",
              "Move / இடமாற்று",
              "Compress / சுருக்கு"
            ],
            "answer": 0,
            "why": "Renaming changes the name, not the file contents or format. / பெயர் மாற்றம் உள்ளடக்கத்தை மாற்றாது.",
            "bankRef": "CBAS-2026-0019"
          },
          {
            "id": "w1-practical",
            "q": "Using fictional lab files, create Drafts, Final and Backup folders inside a course practice folder. Keep report.docx in Drafts, copy it to Final and rename only the copy to weekly-report.docx. Explain Copy versus Move, show the file extension, and describe how you would recover an accidentally deleted lab copy safely.",
            "ta": "கற்பனைப் பயிற்சிக் கோப்புகளுடன் ஒரு பாடக் கோப்புறைக்குள் Drafts, Final, Backup கோப்புறைகளை உருவாக்கவும். report.docx-ஐ Drafts-இல் வைத்துவிட்டு Final-க்கு நகலெடுத்து அந்த நகலுக்கு மட்டும் weekly-report.docx எனப் பெயரிடவும். Copy/Move வேறுபாடு, கோப்பு நீட்சி மற்றும் தவறுதலாக அழித்த பயிற்சி நகலைப் பாதுகாப்பாக மீட்கும் முறையை விளக்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: original remains in Drafts; renamed copy is in Final with .docx unchanged. Copy preserves original; Move changes location. Explain checking the lab Recycle Bin or available backup before recovery; never delete personal files for this exercise. Award 0–2 each for folders, correct copy, rename/extension, recovery explanation and safe file handling."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 1,
          "weekTitle": "C01 Computer hardware and everyday use · C02 Windows and file management",
          "curriculumVersion": "2",
          "topics": [
            "C01 Computer hardware and everyday use: 4 hours (theory 2, practical 2).",
            "Computers, smartphones and common office devices; input, processing, output and storage; CPU, RAM and SSD at a user level; operating systems and applications; ports, peripherals, storage units and licensed software.",
            "Discuss computer generations briefly as background.",
            "C02 Windows and file management: 6 hours (theory 2, practical 4).",
            "Use Windows 11, the desktop, Start menu, task switching and settings.",
            "Create folders, use meaningful names and extensions, search files, copy and move safely, compress folders, use the Recycle Bin, and distinguish local storage from synced cloud folders.",
            "Use zoom, text size and accessibility tools."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0001",
            "CBAS-2026-0002",
            "CBAS-2026-0017",
            "CBAS-2026-0018",
            "CBAS-2026-0019"
          ]
        }
      },
      {
        "instructions": "Week 2: C03 Internet browsing and reliable search · C04 Email cloud storage and collaboration. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 2: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 2 — C03 Internet browsing and reliable search · C04 Email cloud storage and collaboration. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w2-q1",
            "q": "A blog says a government form has changed. Which source should be used to verify the actual instruction?",
            "ta": "அரசுப் படிவம் மாறியது என blog கூறுகிறது. உண்மையான அறிவுரையை எந்த ஆதாரத்தில் சரிபார்க்க வேண்டும்?",
            "type": "choice",
            "options": [
              "Search terms describing the task / பணியை விளக்கும் தேடல் சொற்கள்",
              "Original official publisher / அசல் அதிகாரப்பூர்வ வெளியீட்டாளர்",
              "Publication and effective date / வெளியீடு மற்றும் நடைமுறை தேதி",
              "Underlying evidence / ஆதாரத் தகவல்"
            ],
            "answer": 1,
            "why": "The original publisher supports verification of an official instruction. / அதிகாரப்பூர்வ அறிவுரைக்கு அசல் வெளியீடு தேவை.",
            "bankRef": "CBAS-2026-0033"
          },
          {
            "id": "w2-q2",
            "q": "Two official help pages describe different procedures. What should be checked to determine which applies to the exercise period?",
            "ta": "இரு official help pages வேறு நடைமுறைகளை கூறுகின்றன. பயிற்சி காலத்திற்கு எது பொருந்தும் என்பதை எதனால் தீர்மானிக்க வேண்டும்?",
            "type": "choice",
            "options": [
              "Underlying evidence / ஆதாரத் தகவல்",
              "Original official publisher / அசல் அதிகாரப்பூர்வ வெளியீட்டாளர்",
              "Publication and effective date / வெளியீடு மற்றும் நடைமுறை தேதி",
              "Search terms describing the task / பணியை விளக்கும் தேடல் சொற்கள்"
            ],
            "answer": 2,
            "why": "Dates determine whether guidance fits the relevant period. / காலத்திற்கு பொருந்துகிறதா என்பதை தேதிகள் காட்டும்.",
            "bankRef": "CBAS-2026-0034"
          },
          {
            "id": "w2-q3",
            "q": "A manager must directly act on an approval request. Which recipient field should normally contain the manager?",
            "ta": "Approval கோரிக்கையில் manager நடவடிக்கை எடுக்க வேண்டும். எந்த recipient field-இல் manager இருக்க வேண்டும்?",
            "type": "choice",
            "options": [
              "Reply to the sender only / அனுப்பியவருக்கு மட்டும் பதில்",
              "Bcc / Bcc",
              "Cc / Cc",
              "To / To"
            ],
            "answer": 3,
            "why": "To identifies the main intended recipients. / முக்கிய பெறுநர்களுக்கு To பயன்படும்.",
            "bankRef": "CBAS-2026-0049"
          },
          {
            "id": "w2-q4",
            "q": "The manager is the main recipient, and a colleague should visibly receive a copy for information. Which field fits the colleague?",
            "ta": "Manager முக்கிய பெறுநர்; colleague-க்கு தகவலுக்காக தெரியும் நகல் வேண்டும். எந்த field சரி?",
            "type": "choice",
            "options": [
              "To / To",
              "Bcc / Bcc",
              "Reply to the sender only / அனுப்பியவருக்கு மட்டும் பதில்",
              "Cc / Cc"
            ],
            "answer": 3,
            "why": "Cc keeps visible recipients informed. / தெரியும்படி தகவல் பகிர Cc பயன்படும்.",
            "bankRef": "CBAS-2026-0050"
          },
          {
            "id": "w2-q5",
            "q": "An institute emails unrelated learners without exposing their addresses to one another. Which recipient field fits?",
            "ta": "மாணவர்களின் email முகவரிகளை மற்றவர்களுக்கு காட்டாமல் mail அனுப்ப வேண்டும். எந்த field சரி?",
            "type": "choice",
            "options": [
              "To / To",
              "Cc / Cc",
              "Bcc / Bcc",
              "Reply to the sender only / அனுப்பியவருக்கு மட்டும் பதில்"
            ],
            "answer": 2,
            "why": "Bcc conceals recipients from other recipients. / பெறுநர் பட்டியலை மறைக்க Bcc பயன்படும்.",
            "bankRef": "CBAS-2026-0051"
          },
          {
            "id": "w2-practical",
            "q": "Find two permitted help pages for one task and compare publisher and date. Compose an unsent practice email to trainer@example.test, visibly copy assistant@example.test and explain when Bcc is appropriate. Add a clear subject, attach the checked fictional report and explain how to share a practice document with view-only access. Do not send to real people.",
            "ta": "ஒரு பணிக்கான அனுமதிக்கப்பட்ட இரண்டு உதவிப் பக்கங்களைப் பார்த்து வெளியீட்டாளர் மற்றும் தேதியை ஒப்பிடவும். trainer@example.test-க்கு அனுப்பாத பயிற்சி மின்னஞ்சலை உருவாக்கி assistant@example.test-ஐ Cc-இல் சேர்க்கவும்; Bcc எப்போது பயன்படும் என்பதை விளக்கவும். தெளிவான தலைப்பும் சரிபார்த்த கற்பனை அறிக்கை இணைப்பும் சேர்த்து, ஒரு பயிற்சி ஆவணத்தைப் பார்க்க மட்டும் அனுமதியுடன் பகிரும் முறையை விளக்கவும். உண்மையான நபர்களுக்கு அனுப்ப வேண்டாம்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: compare original publisher/date/relevance; To is the action recipient, Cc a visible copy, Bcc hides unrelated recipient addresses from one another. Verify subject/attachment and viewer rather than editor permission. Award 0–2 each for source checks, recipients, subject/body, attachment check and safe sharing."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 2,
          "weekTitle": "C03 Internet browsing and reliable search · C04 Email cloud storage and collaboration",
          "curriculumVersion": "2",
          "topics": [
            "C03 Internet browsing and reliable search: 4 hours (theory 1, practical 3).",
            "Browsers, tabs, URLs, domains, downloads, bookmarks, Wi-Fi and mobile hotspots.",
            "Search with precise terms and compare results.",
            "Check the publisher, date and original source; recognise advertisements, fake downloads and unreliable answers.",
            "Understand that HTTPS alone does not prove a website is genuine.",
            "C04 Email cloud storage and collaboration: 6 hours (theory 2, practical 4).",
            "Write a clear subject and professional email; use To, Cc and Bcc; manage attachments and signatures.",
            "Use Drive or OneDrive, view and edit permissions, version history, shared documents, online forms, calendar invitations and meeting controls.",
            "Explain sync versus backup and shared-account risks."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0033",
            "CBAS-2026-0034",
            "CBAS-2026-0049",
            "CBAS-2026-0050",
            "CBAS-2026-0051"
          ]
        }
      },
      {
        "instructions": "Week 3: C05 Word processing and business documents. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 3: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 3 — C05 Word processing and business documents. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w3-q1",
            "q": "A report has several chapter titles that should appear consistently and support navigation. Which formatting tool fits?",
            "ta": "Report chapter titles ஒரே வடிவிலும் navigation-க்கும் பயன்பட வேண்டும். எந்த வசதி சரி?",
            "type": "choice",
            "options": [
              "Heading styles / Heading styles",
              "Paragraph spacing / Paragraph spacing",
              "Table / அட்டவணை",
              "Page break / Page break"
            ],
            "answer": 0,
            "why": "Styles provide a consistent semantic heading hierarchy. / Styles தலைப்புகளின் ஒரே அமைப்பை தரும்.",
            "bankRef": "CBAS-2026-0073"
          },
          {
            "id": "w3-q2",
            "q": "A business letter needs uniform gaps between paragraphs without inserting many empty lines. Which setting fits?",
            "ta": "கடித paragraphs இடையே ஒரே இடைவெளி வேண்டும்; பல காலி வரிகள் வேண்டாம். எந்த அமைப்பு சரி?",
            "type": "choice",
            "options": [
              "Heading styles / Heading styles",
              "Paragraph spacing / Paragraph spacing",
              "Page break / Page break",
              "Table / அட்டவணை"
            ],
            "answer": 1,
            "why": "Paragraph spacing controls separation without repeated blank lines. / பல காலி வரிகளுக்குப் பதில் paragraph spacing பயன்படும்.",
            "bankRef": "CBAS-2026-0074"
          },
          {
            "id": "w3-q3",
            "q": "The next report section must always begin on a new page even after earlier text is edited. Which tool fits?",
            "ta": "முந்தைய உரை மாறினாலும் அடுத்த பகுதி புதிய பக்கத்தில் தொடங்க வேண்டும். எந்த வசதி சரி?",
            "type": "choice",
            "options": [
              "Paragraph spacing / Paragraph spacing",
              "Page break / Page break",
              "Heading styles / Heading styles",
              "Table / அட்டவணை"
            ],
            "answer": 1,
            "why": "A page break starts the next section on a new page deliberately. / Page break அடுத்த பகுதியை புதிய பக்கத்தில் தொடங்கும்.",
            "bankRef": "CBAS-2026-0075"
          },
          {
            "id": "w3-q4",
            "q": "An invoice register needs names, dates and amounts in stable columns. Which document structure fits?",
            "ta": "Invoice register-இல் பெயர், தேதி, தொகை சரியான columns-இல் இருக்க வேண்டும். எந்த அமைப்பு சரி?",
            "type": "choice",
            "options": [
              "Table / அட்டவணை",
              "Page break / Page break",
              "Paragraph spacing / Paragraph spacing",
              "Heading styles / Heading styles"
            ],
            "answer": 0,
            "why": "A table keeps repeated records in aligned columns. / மீண்டும் வரும் பதிவுகளை table சரியாக வரிசைப்படுத்தும்.",
            "bankRef": "CBAS-2026-0076"
          },
          {
            "id": "w3-q5",
            "q": "Every page needs the institute name and page number without copying them into the body repeatedly. Which area should be used?",
            "ta": "ஒவ்வொரு பக்கத்திலும் institute பெயரும் page number-மும் வேண்டும். எந்த பகுதி பயன்படும்?",
            "type": "choice",
            "options": [
              "Track changes / Track changes",
              "Print preview / Print preview",
              "Comment / Comment",
              "Header or footer / Header அல்லது footer"
            ],
            "answer": 3,
            "why": "Repeated page information belongs in the relevant page area. / மீண்டும் வரும் page தகவல்கள் header அல்லது footer-இல் இருக்கலாம்.",
            "bankRef": "CBAS-2026-0077"
          },
          {
            "id": "w3-practical",
            "q": "Create a one-page fictional business letter with a heading style, consistent paragraph spacing, a three-column table, a short bulleted list and a page-number footer. Save the editable document and export a PDF. Explain how you checked that the PDF contains the complete table and readable text.",
            "ta": "தலைப்பு நடை, ஒரே மாதிரியான பத்தி இடைவெளி, மூன்று நெடுவரிசை அட்டவணை, சிறிய புள்ளிப் பட்டியல் மற்றும் பக்க எண் அடிக்குறிப்புடன் ஒரு பக்க கற்பனை வணிகக் கடிதம் உருவாக்கவும். திருத்தக்கூடிய கோப்பையும் PDF-யும் சேமிக்கவும். PDF-இல் அட்டவணை முழுமையாகவும் உரை வாசிக்கக்கூடியதாகவும் இருப்பதை எவ்வாறு சரிபார்த்தீர்கள் என விளக்கவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: use heading/paragraph formatting and a real table, not repeated spaces; meaningful file name; editable original plus PDF; check print preview, page boundaries and complete exported table. Award 0–2 each for styles/spacing, table/list, footer/layout, saving/export and final-output checks."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 3,
          "weekTitle": "C05 Word processing and business documents",
          "curriculumVersion": "2",
          "topics": [
            "C05 Word processing and business documents: 8 hours (theory 2, practical 6).",
            "Use Word or an equivalent word processor to create, save and edit documents.",
            "Apply headings, paragraph spacing, page settings, tables, lists, images, spelling checks, headers, footers and page numbers.",
            "Use comments and track changes at an introductory level.",
            "Export to PDF and check print layout."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0073",
            "CBAS-2026-0074",
            "CBAS-2026-0075",
            "CBAS-2026-0076",
            "CBAS-2026-0077"
          ]
        }
      },
      {
        "instructions": "Week 4: C06 Spreadsheet essentials for office work. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 4: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 4 — C06 Spreadsheet essentials for office work. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w4-q1",
            "q": "A classroom register has 20 learners paying ₹3,000 each, 8 paying half that fee, and 4 with full fee waivers. Actual collections are ₹66,000. There are no other charges.\nWhat is the total enrolled learners? Use the stated assumptions. Enter a whole-number count.",
            "ta": "Register-இல் 20 பேர் தலா ₹3,000, 8 பேர் பாதிக் கட்டணம், 4 பேர் முழு கட்டண விலக்கு. வரவு ₹66,000; வேறு charges இல்லை.\nமொத்த மாணவர்கள் எவ்வளவு? கொடுக்கப்பட்ட நிபந்தனைகளைப் பயன்படுத்தவும். முழு எண்ணாக விடையளிக்கவும்.",
            "type": "choice",
            "options": [
              "28 / 28",
              "32 / 32",
              "24 / 24",
              "33 / 33"
            ],
            "answer": 1,
            "why": "Total enrolled learners: 20+8+4 = 32. All rates and allocation rules used are supplied exercise assumptions. / மொத்த மாணவர்கள்: 20+8+4 = 32. விகிதங்கள் மற்றும் பகிர்வு விதிகள் பயிற்சிக்கான கொடுக்கப்பட்ட நிபந்தனைகள்.",
            "bankRef": "CBAS-2026-0097"
          },
          {
            "id": "w4-q2",
            "q": "Office expenses are stationery ₹2,400, internet ₹1,800, repairs ₹3,600 and printing ₹1,200. The monthly budget is ₹10,000. ₹7,500 has been paid; the remainder is payable. Use these exercise categories.\nWhat is the total expenses? Use the stated assumptions. Round the final result to two decimals.",
            "ta": "Office expenses: stationery ₹2,400, internet ₹1,800, repairs ₹3,600, printing ₹1,200. Budget ₹10,000; செலுத்தியது ₹7,500; மீதி payable.\nமொத்த செலவுகள் எவ்வளவு? கொடுக்கப்பட்ட நிபந்தனைகளைப் பயன்படுத்தவும். இறுதி விடையை இரண்டு தசம இடங்களுக்கு கணக்கிடவும்.",
            "type": "choice",
            "options": [
              "₹9,000.00 / ₹9,000.00",
              "₹5,400.00 / ₹5,400.00",
              "₹7,500.00 / ₹7,500.00",
              "₹7,800.00 / ₹7,800.00"
            ],
            "answer": 0,
            "why": "Total expenses: 2400+1800+3600+1200 = ₹9,000.00. All rates and allocation rules used are supplied exercise assumptions. / மொத்த செலவுகள்: 2400+1800+3600+1200 = ₹9,000.00. விகிதங்கள் மற்றும் பகிர்வு விதிகள் பயிற்சிக்கான கொடுக்கப்பட்ட நிபந்தனைகள்.",
            "bankRef": "CBAS-2026-0105"
          },
          {
            "id": "w4-q3",
            "q": "Four assessment marks out of 100 are 62, 78, 84 and 96. The exercise pass mark is 70. The next learner scores 80. All marks are numeric and equally weighted.\nWhat is the sum of the first four marks? Use the stated assumptions. Enter a whole-number count.",
            "ta": "நான்கு marks: 62, 78, 84, 96; ஒவ்வொன்றும் 100-க்கு. Pass mark 70; அடுத்த மாணவர் mark 80. அனைத்திற்கும் சம எடை.\nமுதல் நான்கு marks மொத்தம் எவ்வளவு? கொடுக்கப்பட்ட நிபந்தனைகளைப் பயன்படுத்தவும். முழு எண்ணாக விடையளிக்கவும்.",
            "type": "choice",
            "options": [
              "258 / 258",
              "320 / 320",
              "400 / 400",
              "224 / 224"
            ],
            "answer": 1,
            "why": "Sum of the first four marks: 62+78+84+96 = 320. All rates and allocation rules used are supplied exercise assumptions. / முதல் நான்கு marks மொத்தம்: 62+78+84+96 = 320. விகிதங்கள் மற்றும் பகிர்வு விதிகள் பயிற்சிக்கான கொடுக்கப்பட்ட நிபந்தனைகள்.",
            "bankRef": "CBAS-2026-0113"
          },
          {
            "id": "w4-q4",
            "q": "Every copied formula must use the tax rate in B2. Which reference type is needed for B2?",
            "ta": "Copy செய்யும் எல்லா formulas-மும் B2 tax rate-ஐ பயன்படுத்த வேண்டும். B2-க்கு எந்த reference தேவை?",
            "type": "choice",
            "options": [
              "Absolute reference / Absolute reference",
              "Number format / Number format",
              "Text identifier / Text identifier",
              "Relative reference / Relative reference"
            ],
            "answer": 0,
            "why": "An absolute reference fixes the specified row and column during copying. / Copy செய்யும்போது குறிப்பிட்ட row மற்றும் column மாறாது.",
            "bankRef": "CBAS-2026-0121"
          },
          {
            "id": "w4-q5",
            "q": "A formula should use each new row quantity when copied down. Which reference behaviour fits the quantity cell?",
            "ta": "Formula-ஐ கீழே copy செய்தால் அந்த row quantity-ஐ பயன்படுத்த வேண்டும். எந்த reference சரி?",
            "type": "choice",
            "options": [
              "Absolute reference / Absolute reference",
              "Number format / Number format",
              "Text identifier / Text identifier",
              "Relative reference / Relative reference"
            ],
            "answer": 3,
            "why": "A relative reference moves with the copied formula. / Copy செய்தால் relative reference மாறும்.",
            "bankRef": "CBAS-2026-0122"
          },
          {
            "id": "w4-practical",
            "q": "Create a sheet with quantities 2, 3, 5 in B2:B4 and unit prices 100, 200, 50 in C2:C4. Calculate row totals in D, their grand total, and a 10% discount using the fixed rate in H1. Use a copied absolute reference to H1. Use IF to label row totals above ₹300 as Review and the others OK. Show a hand-check of the results.",
            "ta": "B2:B4-இல் எண்ணிக்கைகள் 2, 3, 5; C2:C4-இல் ஒன்றின் விலைகள் 100, 200, 50 உள்ள விரிதாள் உருவாக்கவும். D நெடுவரிசையில் வரிசை மொத்தங்களையும் கூட்டுத்தொகையையும் கணக்கிடவும். H1-இல் உள்ள 10% தள்ளுபடி விகிதத்தை நிலையான குறிப்பாகப் பயன்படுத்தி சூத்திரத்தை நகலெடுக்கவும். ₹300-க்கு மேல் உள்ள வரிசை மொத்தத்திற்கு Review, மற்றவற்றிற்கு OK என IF பயன்படுத்தவும். முடிவுகளை கையால் சரிபார்த்துக் காட்டவும்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: D2=B2*C2 copied down gives ₹200, ₹600, ₹250; SUM(D2:D4)=₹1,050. Discount =D2*$H$1 copied gives ₹20, ₹60, ₹25; total discount ₹105 and net ₹945. IF(D2>300,\"Review\",\"OK\") flags only ₹600. Award 0–2 each for row formulas, totals/checks, fixed reference, IF result and readable/verified sheet."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 4,
          "weekTitle": "C06 Spreadsheet essentials for office work",
          "curriculumVersion": "2",
          "topics": [
            "C06 Spreadsheet essentials for office work: 12 hours (theory 4, practical 8).",
            "Use Excel cells, rows, columns, worksheets, number formats and tables.",
            "Enter dates and identifiers correctly; preserve leading zeros.",
            "Apply arithmetic, relative and absolute references, SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, IF, SUMIF and COUNTIF.",
            "Sort, filter, validate input, highlight exceptions, chart totals and set print areas."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0097",
            "CBAS-2026-0105",
            "CBAS-2026-0113",
            "CBAS-2026-0121",
            "CBAS-2026-0122"
          ]
        }
      },
      {
        "instructions": "Week 5: C07 Presentations and visual communication · C08 Digital services and payment awareness · C09 Cyber safety and personal data protection. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 5: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 5 — C07 Presentations and visual communication · C08 Digital services and payment awareness · C09 Cyber safety and personal data protection. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w5-q1",
            "q": "A slide contains a long paragraph in tiny text. Which improvement should come first?",
            "ta": "Slide-இல் சிறிய எழுத்தில் நீண்ட paragraph உள்ளது. முதலில் எந்த மாற்றம் செய்ய வேண்டும்?",
            "type": "choice",
            "options": [
              "Attribution and permitted use / மூலக் குறிப்பு மற்றும் அனுமதி",
              "Chart linked to checked data / சோதித்த தரவு கொண்ட chart",
              "Speaker notes / Speaker notes",
              "Readable slide hierarchy / படிக்க எளிய slide அமைப்பு"
            ],
            "answer": 3,
            "why": "Titles and concise content guide attention. / தலைப்பும் சுருக்கமான உள்ளடக்கமும் கவனத்தை வழிநடத்தும்.",
            "bankRef": "CBAS-2026-0137"
          },
          {
            "id": "w5-q2",
            "q": "A sales chart looks attractive but its totals have not been reconciled to the spreadsheet. What is needed before presenting it?",
            "ta": "Sales chart அழகாக உள்ளது; totals spreadsheet-உடன் சரிபார்க்கவில்லை. காட்டும் முன் என்ன தேவை?",
            "type": "choice",
            "options": [
              "Speaker notes / Speaker notes",
              "Readable slide hierarchy / படிக்க எளிய slide அமைப்பு",
              "Chart linked to checked data / சோதித்த தரவு கொண்ட chart",
              "Attribution and permitted use / மூலக் குறிப்பு மற்றும் அனுமதி"
            ],
            "answer": 2,
            "why": "A chart should reflect the verified underlying values. / Chart சரிபார்த்த மதிப்புகளை காட்ட வேண்டும்.",
            "bankRef": "CBAS-2026-0138"
          },
          {
            "id": "w5-q3",
            "q": "A message asks a learner to upload identity details using an unfamiliar government-service link. What should be checked first?",
            "ta": "அறிமுகமற்ற government link-இல் identity details upload செய்ய சொல்கிறது. முதலில் என்ன செய்ய வேண்டும்?",
            "type": "choice",
            "options": [
              "Verify credited funds in the app / App-இல் வரவு பணத்தைச் சரிபார்",
              "Keep OTP confidential / OTP-ஐ ரகசியமாக வை",
              "Verify the official service / அதிகாரப்பூர்வ சேவையைச் சரிபார்",
              "Check the payee before authorising / அனுமதிக்கும் முன் payee-ஐச் சரிபார்"
            ],
            "answer": 2,
            "why": "Sensitive forms should be accessed through a verified service. / தனிப்பட்ட படிவத்திற்கு official service தேவை.",
            "bankRef": "CBAS-2026-0145"
          },
          {
            "id": "w5-q4",
            "q": "A leaked password is used for both email and cloud storage. Which password practice would have reduced the second account risk?",
            "ta": "Email மற்றும் cloud-க்கு ஒரே leaked password உள்ளது. இரண்டாம் account ஆபத்தை எந்த பழக்கம் குறைக்கும்?",
            "type": "choice",
            "options": [
              "Unique password / தனித்துவமான password",
              "Multifactor authentication / பல கட்ட authentication",
              "Supported security updates / Security updates",
              "Minimum required permission / தேவையான குறைந்த அனுமதி"
            ],
            "answer": 0,
            "why": "Different passwords reduce cross-account compromise. / வேறு passwords பல accounts பாதிப்பை குறைக்கும்.",
            "bankRef": "CBAS-2026-0153"
          },
          {
            "id": "w5-q5",
            "q": "A password is stolen, but the account also requires a separate verification factor. Which control provides that additional barrier?",
            "ta": "Password திருடப்பட்டது; account மற்றொரு verification factor கேட்கிறது. எந்த கட்டுப்பாடு இது?",
            "type": "choice",
            "options": [
              "Supported security updates / Security updates",
              "Minimum required permission / தேவையான குறைந்த அனுமதி",
              "Unique password / தனித்துவமான password",
              "Multifactor authentication / பல கட்ட authentication"
            ],
            "answer": 3,
            "why": "MFA adds another factor beyond the password. / Password-க்கு மேலாக MFA பாதுகாப்பு தரும்.",
            "bankRef": "CBAS-2026-0154"
          },
          {
            "id": "w5-practical",
            "q": "Create three readable slides explaining safe use of a fictional online service. Include an attributed permitted image or a simple original visual, clear slide titles and speaker notes. Show a fake message requesting an OTP as an example, explain why it must not be followed, and state how you would find the genuine service. Never use real OTPs or identity documents.",
            "ta": "ஒரு கற்பனை இணையச் சேவையைப் பாதுகாப்பாகப் பயன்படுத்துவது குறித்து வாசிக்கக்கூடிய மூன்று ஸ்லைடுகள் உருவாக்கவும். அனுமதியுள்ள படம் அல்லது சொந்த எளிய காட்சி, தெளிவான தலைப்புகள் மற்றும் பேச்சாளர் குறிப்புகள் சேர்க்கவும். OTP கேட்கும் போலிச் செய்தியை உதாரணமாகக் காட்டி அதை ஏன் பின்பற்றக்கூடாது என்றும் உண்மையான சேவையை எப்படிக் கண்டறிவீர்கள் என்றும் விளக்கவும். உண்மையான OTP அல்லது அடையாள ஆவணங்களைப் பயன்படுத்த வேண்டாம்.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: concise readable slides, suitable contrast and source/ownership note, useful speaker notes; do not disclose an OTP/password; verify the service through its official address/known channel and report suspicious messages. Award 0–2 each for slide structure, visual readability, presentation notes, scam response and verified-service/privacy practice."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 5,
          "weekTitle": "C07 Presentations and visual communication · C08 Digital services and payment awareness · C09 Cyber safety and personal data protection",
          "curriculumVersion": "2",
          "topics": [
            "C07 Presentations and visual communication: 4 hours (theory 1, practical 3).",
            "Create a short presentation using PowerPoint or Slides.",
            "Choose a readable layout, contrast, font size and image source.",
            "Use simple charts, speaker notes and restrained transitions.",
            "Export a PDF and practise presenting a result clearly.",
            "C08 Digital services and payment awareness: 4 hours (theory 2, practical 2).",
            "Understand online forms, uploads, DigiLocker and other government-service workflows, e-commerce receipts, QR codes, UPI and digital payment records.",
            "Explain OTP and PIN confidentiality, fake payment screenshots, collect requests and refund scams.",
            "Use fictional information and demonstration transactions.",
            "C09 Cyber safety and personal data protection: 4 hours (theory 2, practical 2).",
            "Use unique passwords, a password manager concept, multifactor authentication, device locking and updates.",
            "Recognise phishing, suspicious attachments, impersonation and remote-access scams.",
            "Explain least-necessary sharing, privacy settings, backups and the initial response to a suspected compromise."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0137",
            "CBAS-2026-0138",
            "CBAS-2026-0145",
            "CBAS-2026-0153",
            "CBAS-2026-0154"
          ]
        }
      },
      {
        "instructions": "Week 6: C10 Responsible AI for everyday work · C11 Basic troubleshooting and equipment care · C12 Office work portfolio project and final assessment. Answer five knowledge questions and complete the week-specific practical using fictional data only. Explain your checks; never include passwords, OTPs or real customer/learner data. / வாரம் 6: ஐந்து அறிவுக் கேள்விகளுக்கும் பதிலளித்து, இந்த வாரத்தின் நடைமுறைப் பணியை கற்பனைத் தரவுடன் செய்யவும். உங்கள் சரிபார்ப்புகளை விளக்கவும்; கடவுச்சொல், OTP அல்லது உண்மையான தனிப்பட்ட தரவைச் சேர்க்க வேண்டாம்.",
        "method": "Syllabus-aligned review draft: published curriculum v2, week 6 — C10 Responsible AI for everyday work · C11 Basic troubleshooting and equipment care · C12 Office work portfolio project and final assessment. Five knowledge marks plus a separately trainer-marked practical out of 10. Sources and bilingual wording require academic review before publishing.",
        "questions": [
          {
            "id": "w6-q1",
            "q": "A learner asks AI Help me and receives an irrelevant response. Which prompt improvement should come first?",
            "ta": "AI-க்கு Help me என கேட்டால் தொடர்பற்ற பதில் வருகிறது. முதலில் prompt-இல் எதை மேம்படுத்த வேண்டும்?",
            "type": "choice",
            "options": [
              "Specify the output format / Output வடிவத்தை குறிப்பிடு",
              "Provide task and context / பணி மற்றும் சூழலை கொடு",
              "Verify against an original source / அசல் ஆதாரத்துடன் சரிபார்",
              "Check calculations independently / கணக்குகளை தனியாகச் சரிபார்"
            ],
            "answer": 1,
            "why": "A clear task and context make the requested output specific. / தெளிவான பணியும் சூழலும் விடையை மேம்படுத்தும்.",
            "bankRef": "CBAS-2026-0169"
          },
          {
            "id": "w6-q2",
            "q": "AI should return an email with a subject and three short paragraphs. Which instruction communicates that requirement?",
            "ta": "AI ஒரு subject மற்றும் மூன்று சிறிய paragraphs கொண்ட email தர வேண்டும். எந்த அறிவுரை தேவை?",
            "type": "choice",
            "options": [
              "Check calculations independently / கணக்குகளை தனியாகச் சரிபார்",
              "Specify the output format / Output வடிவத்தை குறிப்பிடு",
              "Verify against an original source / அசல் ஆதாரத்துடன் சரிபார்",
              "Provide task and context / பணி மற்றும் சூழலை கொடு"
            ],
            "answer": 1,
            "why": "The requested format should match how the answer will be used. / பயன்பாட்டிற்கு ஏற்ற output வடிவம் தேவை.",
            "bankRef": "CBAS-2026-0170"
          },
          {
            "id": "w6-q3",
            "q": "A monitor remains black and its power indicator is off. What should be checked first?",
            "ta": "Monitor கருப்பாகவும் power light அணைந்தும் உள்ளது. முதலில் எதைச் சரிபார்க்க வேண்டும்?",
            "type": "choice",
            "options": [
              "Check power and connections / Power மற்றும் இணைப்புகளைச் சரிபார்",
              "Check network connectivity / Network இணைப்பைச் சரிபார்",
              "Check free storage / காலி சேமிப்பிடத்தைச் சரிபார்",
              "Check printer status and queue / Printer status மற்றும் queue-ஐச் சரிபார்"
            ],
            "answer": 0,
            "why": "A disconnected device cannot operate normally. / இணைப்பு இல்லாத சாதனம் வேலை செய்யாது.",
            "bankRef": "CBAS-2026-0185"
          },
          {
            "id": "w6-q4",
            "q": "A handover email states a fee total that differs from the attached register. Which task must be completed before sending?",
            "ta": "Handover email total மற்றும் register total வேறுபடுகின்றன. அனுப்பும் முன் எந்த பணி தேவை?",
            "type": "choice",
            "options": [
              "Retain a recoverable backup / மீட்கக்கூடிய backup வைத்திரு",
              "Restrict the shared folder / Shared folder அனுமதியை கட்டுப்படுத்து",
              "Verify the final PDF / Final PDF-ஐச் சரிபார்",
              "Reconcile the spreadsheet total / Spreadsheet total-ஐ சரிபார்"
            ],
            "answer": 3,
            "why": "A handover should use a checked total that agrees with the register. / Handover-இல் register-உடன் பொருந்தும் total தேவை.",
            "bankRef": "CBAS-2026-0193"
          },
          {
            "id": "w6-q5",
            "q": "A report PDF was produced, but one table appears cut off. What must be checked and repaired before delivery?",
            "ta": "Report PDF-இல் ஒரு table வெட்டப்பட்டுள்ளது. Delivery முன் எதை சரிசெய்ய வேண்டும்?",
            "type": "choice",
            "options": [
              "Restrict the shared folder / Shared folder அனுமதியை கட்டுப்படுத்து",
              "Reconcile the spreadsheet total / Spreadsheet total-ஐ சரிபார்",
              "Retain a recoverable backup / மீட்கக்கூடிய backup வைத்திரு",
              "Verify the final PDF / Final PDF-ஐச் சரிபார்"
            ],
            "answer": 3,
            "why": "The delivered PDF must contain every required page and table. / Final PDF-இல் தேவையான பக்கங்களும் tables-மும் இருக்க வேண்டும்.",
            "bankRef": "CBAS-2026-0194"
          },
          {
            "id": "w6-practical",
            "q": "A supplied AI-like draft says that a register containing ₹20 and ₹30 totals ₹60. Independently check and correct it, then write an improved prompt that specifies the given data and a short email format. Prepare a small handover pack containing the checked sheet, a short document and its PDF. Finally explain your first safe check if a monitor is blank and its power light is off. No AI subscription is required.",
            "ta": "கொடுக்கப்பட்ட AI போன்ற வரைவு, ₹20 மற்றும் ₹30 உள்ள பதிவேட்டின் மொத்தம் ₹60 எனக் கூறுகிறது. தனியாகச் சரிபார்த்துத் திருத்தி, கொடுக்கப்பட்ட தரவையும் சிறிய மின்னஞ்சல் வடிவத்தையும் குறிப்பிடும் மேம்பட்ட கேள்வியை எழுதவும். சரிபார்த்த விரிதாள், சிறிய ஆவணம் மற்றும் அதன் PDF அடங்கிய ஒப்படைப்புத் தொகுப்பைத் தயாரிக்கவும். திரை கருப்பாகவும் மின்விளக்கு அணைந்தும் இருந்தால் முதலில் செய்யும் பாதுகாப்பான சரிபார்ப்பை விளக்கவும். AI சந்தா தேவையில்லை.",
            "type": "text",
            "max": 4000,
            "rubric": "Expected: independently calculate ₹20+₹30=₹50; correct the document/email to agree with the sheet; improved prompt states task, input and format and excludes private data; verify PDF/file names; check monitor power and external connections before escalating, never open powered equipment. Award 0–2 each for prompt, verified calculation, safe AI use, basic troubleshooting and coherent final pack."
          }
        ],
        "alignment": {
          "courseId": "computer-basics",
          "week": 6,
          "weekTitle": "C10 Responsible AI for everyday work · C11 Basic troubleshooting and equipment care · C12 Office work portfolio project and final assessment",
          "curriculumVersion": "2",
          "topics": [
            "C10 Responsible AI for everyday work: 4 hours (theory 2, practical 2).",
            "Explain generative AI and its limits in simple terms.",
            "Give context, a clear task and a required format.",
            "Use AI to draft an email, simplify instructions or explain an Excel formula.",
            "Check facts, calculations, tone and sources.",
            "Keep personal and business-sensitive information out of public prompts.",
            "C11 Basic troubleshooting and equipment care: 2 hours (theory 1, practical 1).",
            "Check power, cables, storage space, network status and print queues.",
            "Restart safely, recognise update prompts and collect a useful error description.",
            "Know when to escalate rather than install unknown tools.",
            "Practise safe USB use, comfortable posture and shared-computer logout.",
            "C12 Office work portfolio project and final assessment: 2 hours (theory 0, practical 2).",
            "Combine file management, documents, spreadsheets, communication and source checking in one independent office assignment.",
            "Apply the safety habits practised throughout the course."
          ],
          "sourceQuestionIds": [
            "CBAS-2026-0169",
            "CBAS-2026-0170",
            "CBAS-2026-0185",
            "CBAS-2026-0193",
            "CBAS-2026-0194"
          ]
        }
      }
    ]
  }
};
