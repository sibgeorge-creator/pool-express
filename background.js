const PARENT_ID = 'r1_actions';

const URL_TEMPLATES = {
  drilldown:
    'https://console.sherlock.io/d/dd/drill-down-experience-dashboard' +
    '?from=now-6h&to=now&refresh=5m&timezone=America%2FLos_Angeles' +
    '&var-environment=%21~%22%28%3Fi%29%28pre-production%7Csandbox%29%22' +
    '&var-application=.%2A&var-pool=__POOL__&var-commandname=$__all' +
    '&var-colo=$__all&var-az=$__all&var-groupby=pool&var-groupby=commandName' +
    '&var-latencypercentile=0.99&var-topk=100&orgId=1',

  host_metrics:
    'https://console.sherlock.io/d/dd-hosts/hosts-drill-down-experience-dashboard' +
    '?from=now-6h&to=now&timezone=America%2FLos_Angeles' +
    '&var-environment=%21~%22%28%3Fi%29%28pre-production%7Csandbox%29%22' +
    '&var-application=.%2A&var-pool=__POOL__&var-commandname=$__all' +
    '&var-colo=$__all&var-az=$__all&var-pod=$__all&var-groupby=pool' +
    '&var-groupby=commandName&var-groupby=colo&var-latencypercentile=0.99' +
    '&var-topk=100&orgId=1',

  error_trends:
    'https://console.sherlock.io/d/dd-errors/errors-or-events-drill-down-experience' +
    '?from=now-6h&to=now&timezone=America%2FLos_Angeles' +
    '&var-environment=%21~%22%28%3Fi%29%28pre-production%7Csandbox%29%22' +
    '&var-application=.%2A&var-pool=__POOL__&var-commandname=$__all' +
    '&var-colo=$__all&var-az=$__all&var-groupby=pool&var-groupby=commandName' +
    '&var-groupby=colo&var-latencypercentile=0.99&var-topk=100&orgId=1' +
    '&var-olap_type=Errors&var-appstats_groupby=typename' +
    '&var-lookback=offset%207d&var-user_schema=',
};

function buildUrl(templateKey, pool) {
  return URL_TEMPLATES[templateKey].replace('__POOL__', encodeURIComponent(pool));
}

function createMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: PARENT_ID,
      title: 'SEC Dashboards',
      contexts: ['selection'],
    });

    [
      { id: 'drilldown',          title: "Drilldown Dashboard for '%s'"  },
      { id: 'host_metrics',       title: "Host Metrics for '%s'"         },
      { id: 'error_trends',       title: "Error Trends for '%s'"         },
      { id: 'deployment_history', title: "Deployment History for '%s'"   },
    ].forEach(({ id, title }) => {
      chrome.contextMenus.create({
        id,
        parentId: PARENT_ID,
        title,
        contexts: ['selection'],
      });
    });
  });
}

chrome.runtime.onInstalled.addListener(createMenus);
chrome.runtime.onStartup.addListener(createMenus);

chrome.contextMenus.onClicked.addListener(async (info) => {
  const pool = info.selectionText?.trim();
  if (!pool || !pool.toLowerCase().startsWith('r1')) return;

  switch (info.menuItemId) {
    case 'drilldown':
    case 'host_metrics':
    case 'error_trends':
      chrome.tabs.create({ url: buildUrl(info.menuItemId, pool) });
      break;

    case 'deployment_history':
      await openDeploymentHistory(pool);
      break;
  }
});

async function openDeploymentHistory(pool) {
  try {
    const resp = await fetch(
      `https://concierge.vip.ebay.com/getPoolLabelEnv?pool=${encodeURIComponent(pool)}`
    );
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const { env, label } = await resp.json();

    const appName = env.split('-')[0];

    chrome.tabs.create({
      url: `https://cloud.ebay.com/app/detail/${appName}/workloads/${label}:${env}/jobs`,
    });
  } catch (err) {
    console.error(`[R1 Triage] Deployment history lookup failed for pool "${pool}":`, err);
    chrome.tabs.create({
      url: `data:text/plain,ERROR for pool "${encodeURIComponent(pool)}": ${err.message}`
    });
  }
}
