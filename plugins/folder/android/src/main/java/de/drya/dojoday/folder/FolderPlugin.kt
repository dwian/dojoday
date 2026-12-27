package de.drya.dojoday.folder

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.util.Base64
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.JSArray
import app.tauri.plugin.Plugin
import org.json.JSONObject
import kotlin.concurrent.thread

@InvokeArg
class FolderArgs {
    lateinit var uri: String
}

@InvokeArg
class FileArgs {
    lateinit var uri: String
    lateinit var name: String
}

@InvokeArg
class WriteArgs {
    lateinit var uri: String
    lateinit var name: String
    /** Base64 */
    lateinit var data: String
}

@InvokeArg
class ExportArgs {
    lateinit var name: String
    /** Base64 */
    lateinit var data: String
}

/**
 * Files in a folder chosen by the user, via the Storage Access Framework. The folder can belong to
 * the device, an SD card, a USB stick or a cloud app that provides documents (Nextcloud, Dropbox,
 * Google Drive). Access is granted once and kept across restarts.
 *
 * `uri` is the tree URI returned by `pick`; files are addressed by display name inside it.
 */
@TauriPlugin
class FolderPlugin(private val activity: Activity) : Plugin(activity) {

    companion object {
        private const val MIME = "application/octet-stream"
        private const val ACCESS =
            Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION

        /** Larger files are rejected on import; backups stay far below this. */
        private const val MAX_IMPORT = 64L * 1024 * 1024
    }

    private val resolver get() = activity.contentResolver

    /** Content of a pending export until the user has chosen the target file. */
    private var pendingExport: ByteArray? = null

    /** File I/O off the calling thread; errors are passed to the caller. */
    private fun background(invoke: Invoke, block: () -> Unit) {
        thread {
            try {
                block()
            } catch (e: Exception) {
                invoke.reject(e.message ?: e.javaClass.simpleName, "FOLDER_IO")
            }
        }
    }

    private fun childrenUri(tree: Uri): Uri =
        DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))

    /** Files directly in the folder: display name to document URI. Subfolders are skipped. */
    private fun files(tree: Uri): Map<String, Uri> {
        val result = mutableMapOf<String, Uri>()
        val columns = arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
        )
        resolver.query(childrenUri(tree), columns, null, null, null)?.use { c ->
            while (c.moveToNext()) {
                if (c.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR) continue
                result[c.getString(1)] = DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0))
            }
        }
        return result
    }

    private fun find(tree: Uri, name: String): Uri =
        files(tree)[name] ?: throw IllegalStateException("not found: $name")

    @Command
    fun pick(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
            .addFlags(ACCESS or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        startActivityForResult(invoke, intent, "pickResult")
    }

    /** Resolves `{ uri: null }` if the user cancels. */
    @ActivityCallback
    fun pickResult(invoke: Invoke, result: ActivityResult) {
        val uri = result.data?.data
        val ret = JSObject()
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            ret.put("uri", JSONObject.NULL)
            invoke.resolve(ret)
            return
        }
        resolver.takePersistableUriPermission(uri, ACCESS)
        ret.put("uri", uri.toString())
        invoke.resolve(ret)
    }

    @Command
    fun list(invoke: Invoke) {
        val args = invoke.parseArgs(FolderArgs::class.java)
        background(invoke) {
            val names = JSArray()
            files(Uri.parse(args.uri)).keys.forEach { names.put(it) }
            val ret = JSObject()
            ret.put("names", names)
            invoke.resolve(ret)
        }
    }

    /** Creates a new file. Fails if the name exists or the provider changes it. */
    @Command
    fun write(invoke: Invoke) {
        val args = invoke.parseArgs(WriteArgs::class.java)
        background(invoke) {
            val tree = Uri.parse(args.uri)
            if (files(tree).containsKey(args.name)) throw IllegalStateException("exists: ${args.name}")
            val parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
            val doc = DocumentsContract.createDocument(resolver, parent, MIME, args.name)
                ?: throw IllegalStateException("cannot create ${args.name}")
            try {
                resolver.openOutputStream(doc, "w")!!.use { it.write(Base64.decode(args.data, Base64.NO_WRAP)) }
                if (!files(tree).containsKey(args.name)) throw IllegalStateException("name changed by provider")
            } catch (e: Exception) {
                DocumentsContract.deleteDocument(resolver, doc)
                throw e
            }
            invoke.resolve()
        }
    }

    @Command
    fun read(invoke: Invoke) {
        val args = invoke.parseArgs(FileArgs::class.java)
        background(invoke) {
            val bytes = resolver.openInputStream(find(Uri.parse(args.uri), args.name))!!.use { it.readBytes() }
            val ret = JSObject()
            ret.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP))
            invoke.resolve(ret)
        }
    }

    @Command
    fun delete(invoke: Invoke) {
        val args = invoke.parseArgs(FileArgs::class.java)
        background(invoke) {
            DocumentsContract.deleteDocument(resolver, find(Uri.parse(args.uri), args.name))
            invoke.resolve()
        }
    }

    /** Lets the user choose where to save a single file. Resolves `{ saved: false }` if cancelled. */
    @Command
    fun exportFile(invoke: Invoke) {
        val args = invoke.parseArgs(ExportArgs::class.java)
        pendingExport = Base64.decode(args.data, Base64.NO_WRAP)
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(MIME)
            .putExtra(Intent.EXTRA_TITLE, args.name)
        startActivityForResult(invoke, intent, "exportResult")
    }

    @ActivityCallback
    fun exportResult(invoke: Invoke, result: ActivityResult) {
        val data = pendingExport
        pendingExport = null
        val uri = result.data?.data
        val ret = JSObject()
        if (result.resultCode != Activity.RESULT_OK || uri == null || data == null) {
            ret.put("saved", false)
            invoke.resolve(ret)
            return
        }
        background(invoke) {
            resolver.openOutputStream(uri, "w")!!.use { it.write(data) }
            ret.put("saved", true)
            invoke.resolve(ret)
        }
    }

    /** Lets the user choose a single file to read. Resolves `{ data: null }` if cancelled. */
    @Command
    fun importFile(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*")
        startActivityForResult(invoke, intent, "importResult")
    }

    @ActivityCallback
    fun importResult(invoke: Invoke, result: ActivityResult) {
        val uri = result.data?.data
        val ret = JSObject()
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            ret.put("data", JSONObject.NULL)
            invoke.resolve(ret)
            return
        }
        background(invoke) {
            val bytes = resolver.openInputStream(uri)!!.use { input ->
                val buffer = input.readNBytesCompat(MAX_IMPORT + 1)
                if (buffer.size > MAX_IMPORT) throw IllegalStateException("file too large")
                buffer
            }
            ret.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP))
            invoke.resolve(ret)
        }
    }
}

/** Reads at most `limit` bytes; `InputStream.readNBytes` needs API 33. */
private fun java.io.InputStream.readNBytesCompat(limit: Long): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(64 * 1024)
    var total = 0L
    while (total < limit) {
        val n = read(buffer, 0, minOf(buffer.size.toLong(), limit - total).toInt())
        if (n < 0) break
        out.write(buffer, 0, n)
        total += n
    }
    return out.toByteArray()
}
