// Classic script on top of dist/notify3.global.js. Every text is fixed, so the images do not change between runs.
document.documentElement.dataset.scheme = new URLSearchParams(location.search).get('scheme') ?? 'light';

const n = window.notify3;
// Long timers keep every toast on screen while the screenshot is taken.
n.configure({ duration: 600000, locale: 'en' });

const stack = () => {
    n.error('The file is larger than 10 MB.', { title: 'Upload failed' });
    n.warning('92% of your storage is used.', { title: 'Storage almost full' });
    n.info('Ada mentioned you in Website relaunch.', { title: 'New comment' });
    n.success('Your changes are live.', { title: 'Project saved' });
    n.loading('Preparing 1,240 rows...', { title: 'Exporting CSV' });
};

window.showcase = {
    toasts: stack,
    confirm: () =>
        n.confirm({
            title: 'Delete "Website relaunch"?',
            text: 'The project, its 48 tasks and all files are removed for everyone. This cannot be undone.',
            danger: true,
            confirmText: 'Delete project',
        }),
    prompt: () => {
        n.prompt({
            title: 'Invite a teammate',
            input: 'email',
            inputLabel: 'Email address',
            inputValue: 'grace@example',
            confirmText: 'Send invite',
            icon: 'info',
            validate: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : 'Enter a full email address, like name@company.com'),
        });
        document.querySelector('.notify3__confirm').click();
    },
    dark: () => {
        n.success('Your changes are live.', { title: 'Project saved' });
        n.info('Ada mentioned you in Website relaunch.', { title: 'New comment' });
        n.dialog({ title: 'Publish the release notes?', text: 'Subscribers get an email right away.', icon: 'question', showCancel: true, confirmText: 'Publish' });
    },
};

document.fonts.ready.then(() => {
    document.body.dataset.ready = 'true';
});
