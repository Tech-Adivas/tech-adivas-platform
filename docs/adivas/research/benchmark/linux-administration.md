# Benchmark: Linux Administration (linux-administration, ADV26-046)

- Date: 2026-10-14
- Method: read the ADIVAS plan (content/curriculum-2026/linux-administration.json, briefs/linux-administration.json, STYLE.md), then opened public pages with a text-only fetcher (WebFetch) and ran web searches. No browser was used.
- Limits: a text-only fetcher cannot run scripts; NIELIT PDFs and pages failed with a certificate error, so NIELIT facts are "(search snippet)" only and must be re-checked. Coursera and vendor pages may change. All wording is paraphrased; no fees or prices are included.

## 1. ADIVAS programme as planned

96 hours over 8 weeks, 12 hours a week (4.8 theory, 7.2 lab), Intermediate as published, no command-line experience assumed. Six modules: M1 CLI and filesystem (13.4 h); M2 users, groups, permissions (17.3 h); M3 packages, processes, systemd services (17.3 h); M4 networking, SSH, firewall (17.3 h); M5 Bash, logs, cron, backups (15.4 h); M6 capstone: build, monitor, troubleshoot, recover (15.3 h). Framework weights: labs 25%, knowledge checks 20%, assignments 25%, capstone 30%.

## 2. Reference providers (only what each page states)

| # | Provider and programme | URL opened | Duration | Hours per week | Total hours | Level | Main topics | Assessment / project |
|---|---|---|---|---|---|---|---|---|
| R1 | Linux Foundation: Linux System Administration Essentials (LFS207) | https://training.linuxfoundation.org/training/linux-system-administration-essentials-lfs207/ | self-paced; 12 months access | not stated | 50 to 60 hours of material | Intermediate | Filesystem layout, users, permissions, packages (apt, dnf, zypper), Git, processes, memory and I/O, containers overview, partitions, ext4, LVM, kernel modules, udev, networking, LDAP, firewalls, systemd, backup, Linux Security Modules, rescue | Hands-on labs and assignments; no in-course exam described |
| R2 | Linux Foundation: Introduction to Linux (LFS101) | https://training.linuxfoundation.org/training/introduction-to-linux/ | self-paced; 90 days access | not stated | 60 hours of material | Beginner | 18 chapters: startup, GUI, command line, processes, files, editors, text tools, networking, Bash scripting, local security | Labs, assignments, forums; no formal exam described |
| R3 | Linux Professional Institute: LPIC-1 objectives (exams 101 and 102, objectives version 5.0) | https://www.lpi.org/our-certifications/lpic-1-overview/ and https://www.lpi.org/our-certifications/exam-101-objectives/ | not stated | not stated | not stated (each exam 90 min, 60 questions) | Entry level | Architecture, install and packages, GNU commands, devices and filesystems, shell scripting, desktops, admin tasks (accounts, cron and systemd timers, logging), essential services, networking, security (host setup, SSH, GPG); also systemd, containers, cloud and virtualization guest topics | Two multiple-choice exams |
| R4 | Linux Foundation: LFCS exam (performance-based, outline for sysadmin skills) | https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/ | 2-hour exam | not applicable | not applicable | not stated | Domains and weights: Operations Deployment 25%, Networking 25%, Storage 20%, Essential Commands 20%, Users and Groups 10%; not tied to one distribution | Online proctored command-line tasks |
| R5 | Red Hat: System Administration I (RH124) | https://www.redhat.com/en/services/training/rh124-red-hat-system-administration-i | not stated | not stated | not stated | Introductory | Command line, files, users, permissions, DNF/RPM and Flatpak, processes and services, networking, SSH keys, comprehensive review; page mentions AI-assisted help | No end exam described; review practice only |
| R6 | Packt on Coursera: Linux Foundations and Basic System Administration | https://www.coursera.org/learn/packt-linux-foundations-and-basic-system-administration-2g5xt | listed about 1 week | 10 | about 12 (module estimates, my sum) | Beginner | Install in VirtualBox or cloud, SSH, filesystem, permissions, ACLs, redirection, text processing, tar and gzip | 5 module quizzes of 15 min, 60-min course assessment |
| R7 | NIELIT (Government of India): Certificate Course in Linux Fundamentals (search snippet; page not opened) | https://nielit.gov.in/chennai/chennai/chennai/sites/default/files/Chennai/13.CC31-Certificate%20Course%20in%20Linux%20Fundamentals-Prospectus-10-Oct-2023.pdf (failed to open) | 3 weeks (snippet, 2023 prospectus) | not stated | 90 (snippet) | not stated | not seen | not seen |
| R8 | NIELIT: Certificate Course in System Administration using Unix/Linux (search snippet; page not opened) | https://www.nielit.gov.in/node/16021 (failed to open) | not stated (an older listing said 4 weeks) | not stated | 80, about 40 theory and 40 practical (snippet) | not stated | network administration, shell and AWK programming, mail and file servers (snippet) | not seen |

Also: the Ubuntu Server documentation index (https://ubuntu.com/server/docs/) and the systemd front page (https://systemd.io/) were opened as technical references, not as programmes. Ubuntu lists sections on security (AppArmor, firewalls, OpenSSH 2FA, WireGuard), containers (Docker, LXD), backups, observability, netplan and LVM. systemd.io lists no unit or timer guide on its front page.

## 3. Standards and market

- Skill standard (job role): O*NET OnLine, Network and Computer Systems Administrators, 15-1244.00, https://www.onetonline.org/link/summary/15-1244.00 (page marked updated 2026, site updated 6 Oct 2026). Tasks include security measures, backups and disaster recovery, troubleshooting, monitoring performance. Technology skills listed include Red Hat Enterprise Linux, UNIX shell, Bash, Docker, OpenShift, Ansible, Chef and Puppet. This is a US framework; I did not open an Indian equivalent (the IT-ITeS Sector Skill Council qualification packs were not found).
- Dated demand source: the same O*NET page, quoting Bureau of Labor Statistics data: 2025 employment 323,600; projected change 2025 to 2035 "Decline (-1% or lower)"; 13,400 projected openings 2025 to 2035 (growth plus replacement). This is US data and says nothing about India.
- Not usable: a Linux Foundation hiring report for 2025 was not found in search; older figures (a 2022 jobs report) are not repeated because I did not open them.
- Read-across: the role framework stresses security, backup and recovery and troubleshooting, which ADIVAS already emphasises; automation and containers appear in the role's technology list.

## 4. Comparison

| Dimension | ADIVAS plan | References |
|---|---|---|
| Total hours | 96 (72 percent lab) | LFS207 50 to 60 h, LFS101 60 h, Coursera Packt about 12 h; NIELIT 80 to 90 h (snippet). ADIVAS is above the two Linux Foundation self-paced courses and near the NIELIT figures; it includes a capstone, which the references mostly lack. |
| Calendar | 8 weeks | Self-paced for R1, R2, R6; NIELIT 3 to 4 weeks (snippet). |
| Hours per week | 12 | 10 (Coursera listing); not stated elsewhere. |
| Topics | CLI, users, permissions, apt, processes, systemd, networking, SSH, ufw, Bash, logs, cron, backups, troubleshooting | Same core in R1 to R5. |
| Assessment | Checks, labs, capstone Git repository, drill, viva | Labs and short quizzes (R2, R6), proctored command-line exam (R4), multiple choice (R3). ADIVAS capstone and viva are stronger on authentic evidence. |

Covered by ADIVAS and not seen in the references: a written troubleshooting method, failure and recovery drills, a runbook, Git history for configuration, a restore test with the 3-2-1 rule.

Missing from the original plan, found in references:
- Storage: partitions, mounts, fstab, LVM (R1, R3, R4: 20% of LFCS domains).
- Containers overview (R1, R3) and the idea of virtualisation guests and cloud-init (R3).
- Unit hardening and mandatory access control (R1 mentions Linux Security Modules; Ubuntu docs list AppArmor).
- Links and ACLs, text tools (R6); configuration management and Ansible (O*NET technology list).
- Outdated for 2026: nothing wrong, but plain SysV or ifconfig habits would be; the plan uses systemd, ip, ss, netplan and nftables. Local network tools differ by release, so a review note exists.

## 5. Recommendation

- Hours: keep 96. It sits between the 60-hour Linux Foundation courses and the 90 to 150 hour Indian short courses (snippet), and a real capstone justifies it. Do not lengthen. Shortening to about 60 hours would cut the lab practice that the references lack.
- Calendar: 8 weeks at 12 hours is reasonable for college learners; it is heavy for school learners and working professionals alongside a job.
- Pace options: standard 8 weeks (12 h a week); intensive 4 weeks (24 h a week; only for full-time learners, needs a rest day and a pre-built VM); weekend two 6-hour days a week for 8 weeks, or one 6-hour day for 16 weeks for working learners.
- Topics: added inside the same hours (see the overlay review notes): unit hardening, AppArmor look, ln and setfacl, text tools, a spare disk with fstab, one container demonstration, idempotent setup script and Git from week 7. Not added: LVM, RAID, SELinux, kernel modules, LDAP (candidates for a follow-on course). Nothing was dropped.
- Placement: week 5 carries service start order and persistence because the question bank is tied to it; it is now linked to networking by serving nginx on its port after reboot. The institute may prefer to move those skills to week 4 and rebalance the bank.
- Confidence: medium for hours and weeks (few references state hours; NIELIT facts are snippets); medium-high for topics (LPI, LFCS and RH124 agree).

## 6. Unverified

- NIELIT durations and hours (search snippets, pages failed to open).
- Indian sector skill council qualification pack for system administrators: not found.
- Any India-specific demand figure; the O*NET and BLS numbers are US only.
- LPI exam hours of study, Red Hat course length (not stated).
- Coursera listing times can differ between mirror pages.
