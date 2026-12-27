<!-- prettier-ignore-start -->
{% if include.title != "no" %}
**Standard options**
{% endif %}
`-h, --help`
: Print the generator's options and usage.

`--skip-cache`
: Do not remember prompt answers. Default is false.

`--skip-install`
: Do not automatically install dependencies. Default is false.

`-c, --config`
: JSON file name or value to configure options

`--format`
: Format generated code using `npm run lint:fix`

`-y, --yes`
: Skip all confirmation prompts with default or provided value

{% comment %} Callers supply the generator command and its JSON config. {% endcomment %}
{% if include.config_heading %}
### {{ include.config_heading }}
{% endif %}
{% if include.config_note %}
{{ include.config_note }}
{% endif %}

To provide generator options with `--config`, use any of the following commands.
For the file examples, save the JSON from the first command as `config.json`.
Reading the configuration from standard input enables `--yes` automatically.

```sh
lb4 {{ include.command }} --config '{{ include.config }}' --yes
lb4 {{ include.command }} --config config.json --yes
cat config.json | lb4 {{ include.command }} --config stdin
lb4 {{ include.command }} --config stdin < config.json
lb4 {{ include.command }} --config stdin <<'EOF'
{{ include.config }}
EOF
```
<!-- prettier-ignore-end -->
