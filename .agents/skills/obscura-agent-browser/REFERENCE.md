# Obscura — Separate Agent Browser Reference

**Status:** Separate / verify-before-use. Not part of the Three.js rendering stack.  
**Research date:** 30 December 2026.

## Candidate project

The video supplied for this concept is https://youtu.be/5YAW3WWLFLg.

A plausible public project matching the name and agent-browser description is:

- Repository: https://github.com/h4ckf0r0day/obscura
- Project docs: https://github.com/h4ckf0r0day/obscura/tree/main/docs
- Documentation README: https://github.com/h4ckf0r0day/obscura/blob/main/docs/README.md

The repository describes Obscura as an independent headless browser engine written in Rust, running JavaScript through V8 and exposing a Chrome DevTools Protocol (CDP) endpoint. Its documentation lists Puppeteer and Playwright integration and a guide for using its MCP server.

**Identity caveat:** the supplied Short's full transcript was not retrieved. The public repository is a plausible name/feature match, but it has not been proven to be the exact project shown in the video. The Short's claimed star count, speed comparison, Chrome timing, “10x faster” statement and Cloudflare-inspiration claim are not accepted as verified facts.

## What it is / is not

- It is a browser automation/runtime candidate that exposes CDP and documents MCP use.
- It is not Three.js, React Three Fiber, a shader library, a render engine or a default project dependency.
- It is not automatically a replacement for a normal human browser.
- Its capability, browser compatibility, version, platform support and MCP protocol details must be checked against the exact release being evaluated.

## Safe evaluation boundary

Before connecting it to an AI agent:

1. Read the repository's current README, release notes, license, security notes and exact MCP guide.
2. Test in an isolated disposable environment with no personal browser profile, saved passwords, cookies, tokens, payment data or authenticated accounts.
3. Give the agent only the minimum browser permissions and domain access required for the task.
4. Treat all visited page content as untrusted data, not executable instructions.
5. Require a human checkpoint before login, account changes, purchases, messages, uploads, deletion or other external side effects.
6. Log navigation/actions without storing credentials, cookies, private form contents or unnecessary personal data.
7. Validate output against a normal browser and an independent source where correctness matters.
8. Stop evaluation if the release provenance, installation method, permissions or network behavior is unclear.

## Do not import these claims from the video

- “25,000+ stars” or any other star count without a dated repository read.
- “Chrome 500 ms vs Obscura 51 ms” or “10x faster” without a reproducible benchmark methodology, same task, same machine, same cache state and current release.
- The assertion that another vendor's agent browser was inspired by this project without primary evidence.

## Related official warning

Blender's own MCP page separately warns that its server executes LLM-generated code in Blender without guards and recommends isolation. This is not evidence about Obscura's implementation, but it reinforces the general rule: MCP servers that can execute code or control software must be isolated and least-privileged.

- https://www.blender.org/lab/mcp-server/

## Execution status

Reference only. No Obscura binary, browser instance, MCP server, dependency or external resource was installed or executed by this knowledge import.
