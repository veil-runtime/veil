"""Release gate regressions; mocked registry, no publication or deployment."""
import hashlib
import importlib.util
import json
import unittest
from unittest.mock import patch
from pathlib import Path

spec = importlib.util.spec_from_file_location('release', Path(__file__).with_name('verify-core-release.py'))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class ReleaseGateTests(unittest.TestCase):
    def metadata(self, version='1.0.0'):
        return json.dumps({'name': '@veil-runtime/core', 'version': version,
                           'dist': {'tarball': 'https://registry.npmjs.org/@veil-runtime/core/-/core-1.0.0.tgz'}}).encode()

    def test_held_does_not_claim_or_require_v1_publication(self):
        with patch.object(release, 'fetch') as fetch:
            release.publication('0.6.0')
            fetch.assert_not_called()

    def test_missing_publication_fails_closed(self):
        with patch.object(release, 'fetch', side_effect=OSError('404')):
            with self.assertRaises(OSError):
                release.publication('1.0.0')

    def test_wrong_identity_fails(self):
        with patch.object(release, 'fetch', return_value=self.metadata('0.6.0')):
            with self.assertRaisesRegex(ValueError, 'identity'):
                release.publication('1.0.0')

    def test_different_bytes_fail(self):
        with patch.object(release, 'fetch', side_effect=[self.metadata(), b'wrong bytes']):
            with self.assertRaisesRegex(ValueError, 'differs'):
                release.publication('1.0.0')

    def test_exact_bytes_pass(self):
        artifact = b'qualified test artifact'
        with patch.object(release, 'SHA256', hashlib.sha256(artifact).hexdigest()), patch.object(
                release, 'fetch', side_effect=[self.metadata(), artifact]):
            release.publication('1.0.0')

    def test_stale_install_rejected(self):
        with self.assertRaisesRegex(ValueError, 'mismatch'):
            release.content_checks(lambda _: b'<title>Veil</title>Intelligence can propose npm install @veil-runtime/core@0.6.0', '1.0.0')

    def test_prelaunch_v1_install_rejected(self):
        routes = dict(release.ROUTES)
        with patch.object(release, 'ROUTES', {'getting-started/core-v1.html': routes['getting-started/core-v1.html']}):
            def read(route):
                if route == 'developer.html':
                    return b'<title>Veil developer documentation</title>Published Core release: v0.6.0<link href="/veil/assets/style.css">'
                if route == 'assets/style.css':
                    return b'body{}'
                return b'<title>Veil Core v1 onboarding</title>Published Core release: v0.6.0 Core 1.0.0 is qualified but unpublished npm install @veil-runtime/core@1.0.0'
            with self.assertRaisesRegex(ValueError, 'prelaunch output'):
                release.content_checks(read, '0.6.0')

    def test_stale_shared_layout_rejected(self):
        def read(route):
            if route == 'index.html':
                return b'<title>Veil</title>Intelligence can propose npm install @veil-runtime/core@1.0.0'
            return b'<title>Veil developer documentation</title>Published Core release: v0.6.0'
        with self.assertRaisesRegex(ValueError, 'shared layout'):
            release.content_checks(read, '1.0.0')

    def test_unknown_and_unpublished_candidate_versions_fail_closed(self):
        with patch.object(release.json, 'loads', return_value={'version': '1.2.0'}):
            with self.assertRaisesRegex(ValueError, 'Unsupported website release version'):
                release.version()
        with patch.object(release.json, 'loads', return_value={'version': '9.9.9'}):
            with self.assertRaisesRegex(ValueError, 'Unsupported website release version'):
                release.version()

    def test_smoke_retry_is_bounded(self):
        with patch.object(release, 'fetch', side_effect=OSError('delivery failed')) as fetch, patch.object(release.time, 'sleep'):
            with self.assertRaises(OSError):
                release.smoke('https://example.invalid/veil/', '1.0.0')
            self.assertEqual(fetch.call_count, 3)


if __name__ == '__main__':
    unittest.main()
