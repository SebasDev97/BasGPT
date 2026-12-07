<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ config('app.name', 'BasGPT') }}</title>
    @fonts
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.tsx'])
</head>
<body class="text-[#d6d3e8] antialiased">
    <div
        id="root"
        data-model="{{ $model }}"
        data-conversations-endpoint="{{ route('conversations.index') }}"
        data-models-endpoint="{{ route('models') }}"
        data-default-system-prompt="{{ $defaultSystemPrompt }}"
    ></div>
</body>
</html>
