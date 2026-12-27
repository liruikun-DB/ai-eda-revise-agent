const out = {};
try { out.version = eda.sys_Environment.getEditorCurrentVersion(); } catch (e) { out.versionErr = e.message; }
try { out.isClient = eda.sys_Environment.isClient(); } catch (e) { out.isClientErr = e.message; }
try { out.halfOffline = eda.sys_Environment.isHalfOfflineMode(); } catch (e) { out.halfErr = e.message; }
try { out.projectPaths = await eda.sys_FileSystem.getProjectsPaths(); } catch (e) { out.projectPathsErr = String(e && e.message || e); }
try { out.edaPath = await eda.sys_FileSystem.getEdaPath(); } catch (e) { out.edaPathErr = String(e && e.message || e); }
try { out.docPath = await eda.sys_FileSystem.getDocumentsPath(); } catch (e) { out.docPathErr = String(e && e.message || e); }
return out;
