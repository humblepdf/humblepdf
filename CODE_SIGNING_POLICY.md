# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org)

## Status

HumblePDF has applied to the SignPath Foundation for free code signing. Until the application
is accepted and this section says otherwise, release files are **not** code-signed. All
releases up to and including 0.7.0 are unsigned; check them with the SHA-256 files attached to
each release.

## What is signed

- The Windows files attached to each [GitHub release](https://github.com/humblepdf/humblepdf/releases):
  `HumblePDF.exe` (portable) and `HumblePDF_<version>_x64-setup.exe` (installer).
- They are built only by the release workflow
  ([`.github/workflows/release.yml`](.github/workflows/release.yml)) on GitHub Actions, from a
  `v*` tag of this repository. Files built on a developer's PC are never signed.
- Only files built from this repository's own source and build scripts are signed. Third-party
  components are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); they are built into
  the app or included in the installer as their maintainers publish them, and are not signed
  as HumblePDF.
- Every signing request is approved by hand by an approver before the release is published.

## Team roles

- Committers and reviewers: [members of the humblepdf organization](https://github.com/orgs/humblepdf/people).
  Changes from anyone else, such as pull requests, are reviewed by a committer before they are
  merged.
- Approvers: [owners of the humblepdf organization](https://github.com/orgs/humblepdf/people?query=role%3Aowner).

Team members must use multi-factor authentication for GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically
requested by the user or the person installing or operating it.

HumblePDF works offline and makes no network requests. A web or mail link inside a PDF is
handed to the default browser or mail program only after the user confirms the address.
Documents are never uploaded. Settings and saved signature images stay in the user's profile on
the PC.

## Installation and removal

The installer installs HumblePDF for the current user only, without administrator rights. It
adds a Start menu shortcut and offers HumblePDF in **Open with** for PDF files, but it does not
change the default app for PDFs; only the user chooses that in Windows. HumblePDF is removed
from **Settings → Apps**, which also removes these entries. The portable `HumblePDF.exe`
installs nothing.

## Reporting a problem

If you believe a signed HumblePDF file is harmful or breaks this policy, please
[open an issue](https://github.com/humblepdf/humblepdf/issues) or contact SignPath at
support@signpath.io.
