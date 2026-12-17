"""Validate the private reporting batch at startup without logging sales data."""
import os

def post_worker_init(worker):
    if os.environ.get('RENDER') and os.environ.get('FABI_REPORTS_V1'):
        import fabi_reports
        try:
            ledger=fabi_reports.load()
            summary=fabi_reports.report(ledger)
            worker.log.info('FABi verified: days=%d weeks=%d', len(ledger['days']),sum(bool(v) for v in summary.values()))
        except ValueError:
            worker.log.warning('FABi report rejected')
