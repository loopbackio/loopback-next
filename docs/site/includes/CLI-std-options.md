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

For example, pass the JSON directly and use `--yes` to accept the defaults for
any remaining prompts:
```sh
lb4 {{ include.command }} --config '{{ include.config }}' --yes
```

Or save the same JSON as `config.json` and pass the file or its contents:
```sh
lb4 {{ include.command }} --config config.json --yes
cat config.json | lb4 {{ include.command }} --config stdin
lb4 {{ include.command }} --config stdin < config.json
```

You can also send the JSON on standard input using a here-document:
```sh
lb4 {{ include.command }} --config stdin <<'EOF'
{{ include.config }}
EOF
```

`--format`
: Format generated code using `npm run lint:fix`

`-y, --yes`
: Skip all confirmation prompts with default or provided value
<!-- prettier-ignore-end -->
