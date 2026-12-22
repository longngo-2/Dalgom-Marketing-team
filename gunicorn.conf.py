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

    if os.environ.get('RENDER') and os.environ.get('RENDER_GIT_COMMIT'):
        from threading import Thread
        from paper_push import notify_release_when_live
        Thread(target=notify_release_when_live,args=(os.environ['RENDER_GIT_COMMIT'],),daemon=True).start()
