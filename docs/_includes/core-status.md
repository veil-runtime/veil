{% if site.data.core.version == '1.2.0' %}
**Veil Core v1.2.0 is published on npm.** The 19 capability packages and eight runtime packages are also public at 0.1.0, completing the 28-package v1.2 release. Verify the registry artifact before installing it.
{% elsif site.data.core.version == '1.1.0' %}
**Veil Core v1.1.0 is the documented version.** Check npm availability and verify registry bytes before installing `@veil-runtime/core@1.1.0`; use the qualified local artifact for pre-publication evaluation.
{% else %}
**Core 0.6.0 is the published release. Core 1.0.0 is qualified but unpublished; publication is on hold.** Use the published installation guide for npm adoption. The v1 guide supports local artifact evaluation until publication is verified.
{% endif %}
