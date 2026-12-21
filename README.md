# Ledger Watch for GitHub Pages

The public report, comparison tracker and iPhone widget run from a static website. A separate cloud task researches and publishes the next edition. GitHub repository access protects updates. The public site has no write endpoint, secrets or account data. No package install or paid API key is needed for these scripts.

## Set up once

Use a dedicated repository named ledger-watch with GitHub Pages. Set the Pages publishing source to the default branch and /docs. GitHub Free requires a public repository for Pages. Get approval before public repository creation and limit access to this one project. A private repository on a qualifying plan is another option, provided the website is publicly readable. Use only the files in this package. Exclude private prompts, credentials, conversations and personal data.

Use Node 22 or later and Python 3.10 or later with Europe/London time zone data. From the repository root run the following, replacing OWNER with the actual Pages owner. Include the repository path and trailing slash. If a custom domain applies use its canonical URL instead.

    python3 scripts/publish.py test
    python3 scripts/publish.py init https://OWNER.github.io/ledger-watch/
    python3 scripts/publish.py test

The first build recreates the six archived editions from 14 to 19 December 2026 and their original times. It does not count as a new review. To catch up once, before the first independent run, use python3 scripts/publish.py sync OLD_PUBLIC_ROOT/ with the old HTTPS dashboard root supplied in the handoff. Only newer archived days are imported. If the old host is unavailable the six included editions still work. Disclose any gap and extend the next research window. Keep gaps blank. Do not keep syncing after the switch.

Commit source, public-url.txt, history.json, any editions/ and docs/ together. Keep working files outside the repository. Push directly to the configured publishing branch with the owner’s permission. No force push. Configure Pages after the first push if necessary. A default Claude branch or unmerged pull request alone will not refresh the site. Verify with python3 scripts/publish.py verify. It polls the published dashboard, installation page, tracker, widget code, archive and both JSON files and compares each with the build. A deployment delay needs another read, never a rewritten edition.

## Automate

Use one Claude Code cloud scheduled task linked to this repository, with internet access to public primary sources, DeFiLlama and the Pages site. Set daily 05:30 Europe/London, including weekends. Confirm the next run in UK time and verify daylight saving. A plain five-field cron uses UTC. If supported use CRON_TZ=Europe/London 30 5 * * * or the local-time picker. If fixed UTC is the only choice, adjust for UK clock changes and disclose that difference. Do not use a local desktop loop. Copy DAILY.md into the task prompt and replace PUBLISH_BRANCH with the exact configured name. Model usage and subscription limits apply. Do not enable paid overages.

Test with Run now, confirm actual write permissions and read the live files without credentials. If today's edition already exists, validate it without changing its timestamp. For a same-day write test use a temporary public text file containing only a test date in docs/, push, read back, then remove that test file and verify its removal. Never publish a fake alert. Require an independent dated run before calling the migration complete. Review the next scheduled log for skipped runs, network restrictions and prompts for approval.

## iPhone

After live verification open the new widget/ page, tap Copy Scriptable code, replace the contents of the existing Ledger Watch script, preview and save. Keep its name, Large size, Open App and blank widget parameter. The template source contains a placeholder URL. Only the generated code on widget/ or docs/widget.js has the configured address. The widget reads widget.json, checks London dates locally, uses its saved copies if a request fails and flags overdue data at 07:15. It requests checks from 06:00, targets 07:00, retries while waiting and asks again at midnight after success. iOS controls the actual timing. The dashboard and tracker mark old editions using a browser clock. Static JSON status is as published, so readers must also check the date.

The widget display and push notifications are separate. Confirm whether Claude supports selective notifications in the chosen environment. If it sends generic notices or cannot send push alerts, there is an optional phone fallback in the generated script. In Apple Shortcuts create personal time-of-day automations at 07:00 and 07:30 UK time, daily, Run Immediately. Use Scriptable’s Run Script action, choose Ledger Watch and pass the plain text check as the shortcut parameter. Leave the Home Screen parameter empty. Allow notifications and test once in person. These times follow the device clock, so adjust when travelling. Use a single notification route. This mode alerts at most once per edition, stays quiet on a verified quiet day, and can warn after two failed checks at least ten minutes apart once overdue. It cannot force iOS to redraw a widget. If the task or device cannot run, delivery is not guaranteed.

## Public contract

* Dashboard at the root, tracker/ and widget/ folders, widget.js, feed.json, widget.json and archive/YYYY-MM-DD.json. Never drop the repository subpath.
* history.json is the original import. editions/ accumulates later records. Rebuild with python3 scripts/publish.py build. Do not edit docs by hand. The tracker keeps the last 60 calendar days and shows 7 and 30 day ratios. The daily archive is retained separately.
* All money in USD. The four row arrays in tracker.days are Solana, Ethereum, Tron and BNB Chain. Each array holds transactions, active addresses, DEX volume, app fees, app revenue, chain revenue per address, stablecoin supply in USD, native market cap and chain revenue. Missing observations stay null. See MORNING.md for the different input order.
* If publication fails, preserve the last valid report. Check whether the push already landed, repair a failed deployment or revert only a known bad publication through a normal reviewed commit. Never backdate a new review. Keep the old site, automation and original widget available until the first independent scheduled edition and phone check succeed.

## Official setup references

[Claude Code cloud tasks](https://code.claude.com/docs/en/routines) · [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Apple widget refresh](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date)
