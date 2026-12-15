# Changelog

What changes for people who use cvac. Versions follow [semantic versioning](https://semver.org). The file format has its own version, `cvac: 1`, see [SPEC.md](SPEC.md).

## Unreleased

- `cvac gallery --samples` leaves out your own CV, for a public page of the designs.
- The browser's back button closes an opened design in the gallery, and every design has an address to link to.
- Cards in the gallery line up when their descriptions differ in length.

## 0.1.0

The first release.

- Sixteen designs, each in four colors, mixed from headers, timelines, photo shapes and styles.
- `cv.yaml` and `design.yaml`, version 1 of the format, with JSON Schemas for editors.
- `cvac init`, also from a JSON Resume with `--from resume.json`.
- `cvac check`, `build`, `pdf`, `dev` and `gallery`. `page.fit` tightens a PDF until it fits.
- An editor in the browser that keeps comments in your YAML and never overwrites changes made elsewhere.
- Headings and dates in English, German, French and Spanish. Dates as 05/2022 or as May 2022.
- GitHub repositories with their stars, cached between runs. `GITHUB_TOKEN` and `--offline` are supported.
- A Docker image.
