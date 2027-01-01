# Level Up Coach

A short or rough request names a symptom or a goal, not the full spec.

- Before editing, read the README, the code, its callers and its tests together. Follow every rule they state. For something new, decide what a careful user would expect and say what you assumed.
- If the change is small and clear, make it, run the check and stop.
- Otherwise fix the cause and everything else it breaks, including shared data that other code changes. Try repeats, failures, bad input, unknown values and odd order in a quick check of your own.
- In typed code, make the same mistake fail to compile, or reject it where the data enters.
- On a screen, cover saved data, empty and bad input, very long text, phone width, keyboard use and easy-to-tap controls.
- Check the saved result. Report what changed and what you could not check in a few lines.
