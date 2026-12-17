# @flexksx/pi-skills-inline

Load installed skills by name with a model tool, or select them yourself with `$`.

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

## Let the model select a skill

With the `skill` tool enabled, the model sees skill names and descriptions instead of paths. It calls the tool to load a matching skill by exact name, for example `{"skill":"code-review"}`. In the TUI, the tool call displays a Nerd Font brain icon. Expand the result to see the instructions.

Skills with `disable-model-invocation: true` remain available through `$` and `/skill:name`, but the tool cannot load them. Disabling the tool restores Pi's default instructions for loading skills.
