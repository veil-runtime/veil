{% if site.data.core.version == '1.2.0' %}
**Veil Core v1.2.0 is published on npm.** Verify the registry artifact before installing it. The 19 capability packages are also public at 0.1.0; the eight runtime packages remain pending maintainer publication, so the coordinated v1.2 release is not complete.
{% elsif site.data.core.version == '1.1.0' %}
**Veil Core v1.1.0 is the documented version.** Check npm availability and verify registry bytes before installing `@veil-runtime/core@1.1.0`; use the qualified local artifact for pre-publication evaluation.
{% else %}
**Core 0.6.0 is the published release. Core 1.0.0 is qualified but unpublished; publication is on hold.** Use the published installation guide for npm adoption. The v1 guide supports local artifact evaluation until publication is verified.
{% endif %}
