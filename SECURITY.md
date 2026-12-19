# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x | Yes |

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Instead, report them privately through GitHub's "Report a vulnerability" advisory form on the repository's Security tab, or contact the maintainer directly.

Include:

- A description of the issue and its impact.
- Steps to reproduce (command, input file or code snippet).
- The affected version and Node.js version.

You can expect an acknowledgement within a few days and a coordinated disclosure once a fix is available.

## Security model

This toolkit is an offline CLI and library:

- It performs no network requests.
- It reads and writes a local JSON file in the configured data directory.
- It does not execute user-provided code; templates are rendered with simple placeholder substitution.

The main risk to keep in mind is untrusted input: a crafted `project.json` is still just data, but always review documents from unknown sources before exporting or committing them.
