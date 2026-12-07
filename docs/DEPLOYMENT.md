# Deployment

## Local development

```sh
npm ci
npm run dev
```

The local URL defaults to [http://localhost:3000](http://localhost:3000). The default workspace requires no environment file. Use `.env.example` for the optional server features. Keep local values in `.env.local` for Next.js or set process environment variables when invoking stand-alone scripts.

## GitHub

After the repository owner authorizes publication, run these commands from a writable project checkout. If that checkout has no Git metadata, run `git init -b main` first. Review `git status --short` before staging the project.

```sh
git add .
git commit -m "Build CommerceOS AI portfolio prototype"
gh repo create commerce-os-agentic-platform --private --source=. --remote=origin --push
```

For an existing authorized remote, check the URL with `git remote -v` and push the intended branch with `git push -u origin HEAD`. Set the repo visibility according to the owner's approval.

Run lint, type checking, unit tests, the MCP client smoke test, Playwright, and the production build before release. GitHub Actions provides repeatable checks.

## Vercel

After the owner approves deployment, authenticate with the intended account, link the project, and create a preview. Verify the runtime selected by Vercel against the project’s Node.js version range.

```sh
npx vercel login
npx vercel link
npx vercel
```

After reviewing the preview, deploy to production when authorized:

```sh
npx vercel --prod
```

The public sandbox requires no Vercel secrets. Leave the optional LLM key unset on the public demo. Enable it in a restricted environment to avoid anonymous requests consuming provider budget. Run the stdio MCP tool server as a separate local or managed process. Vercel's hosted Next.js app serves the web workspace.

## Release scope

A Vercel deployment is suitable for the synthetic public demo. Merchant use requires tenant-scoped authorization, encrypted durable persistence, source access controls, monitoring, and merchant-approved operational policies.
