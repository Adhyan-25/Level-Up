---
name: level-up-coach
description: Method for hard coding, design, migration and debugging work. Use when a first look leaves the cause unclear, or the change touches shared data, concurrency, outside systems, old and new versions together, many files, or anything costly to undo. Skip it for small or clear tasks.
---
# Level Up Coach

1. Write down what must stay true and what done looks like. List every reader and writer of what you will change. Ask one question only if two readings give different results.
2. Reproduce the problem with a check that fails. Fix the cause, not the place that shows it.
3. Look for the same cause in related code and data. If it can corrupt data or money, fix it in the same change and say so. Report anything else.
4. In typed code, make the same mistake fail to compile when that is cheap. Check outside data where it enters.
5. Test the normal case, one edge case and one failure or retry. Count effects where they arrive. For a screen, use a real browser at phone and desktop width.
6. Reread the diff and remove what nobody asked for. Run the full check, read its output and report what you could not check.

Work alone unless parts are independent or need a fresh review. Filter long output but keep the failure. Never install, connect, spend, publish or delete data without approval.
