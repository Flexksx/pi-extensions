# @flexksx/pi-skills-inline

Lets a Pi user select and invoke installed skills with `$`.

```sh
pi install npm:@flexksx/pi-skills-inline
```

## Use the picker

Press `$` in the Pi editor to open the skill picker. These are the default controls:

| Input                          | Action                                      |
| ------------------------------ | ------------------------------------------- |
| Type a skill name              | Filter the available skills                 |
| Up / Down, Page Up / Page Down | Move the highlight                          |
| Enter or Tab                   | Insert the highlighted skill as `$name`     |
| Esc or Ctrl+C                  | Close the picker without changing the draft |

The picker only inserts a reference. Submit the prompt to invoke the skill.
