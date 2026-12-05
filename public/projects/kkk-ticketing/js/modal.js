function readURLmodal(input) {
    if (input.files && input.files[0]) {
        var reader = new FileReader();
        reader.onload = function (e) {
            $('#profile-photo-modal').attr('src', e.target.result);
        }
        reader.readAsDataURL(input.files[0]);
    }
}

$(".file-upload-modal").on('change', function () {
    readURLmodal(this);
});


$('#profile-save').on('submit', (e) => {
    e.preventDefault();

    spinner(TURN_ON, $('#profile-save-btn'));

    var form_data = new FormData($('form#profile-save')[0]);
    clean_validation();

    axios.post($('form#profile-save').attr('action'), form_data)
        .then((response) => {
            $('#modal-profile').modal('toggle');
            $('.file-upload-modal').val('');
            toast(response.data.toast_type, response.data.toast_message, response.data.toast_title);
        })
        .catch((error) => {
            const errors = error.response.data.errors;
            $.each(errors, (k, v) => {
                $("input.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("select.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("textarea.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
            });
            $('.has-error')[0].scrollIntoView();
        })
        .then(() => {
            spinner(TURN_OFF, '.spinner');
        });
});

$('#createticket').click(function(){
    $('#modal-create-ticket').modal('toggle');
});

$('#ticket-save').on('submit', (e) => {
    e.preventDefault();

    spinner(TURN_ON, $('#ticket-save-btn'));

    var form_data = new FormData($('form#ticket-save')[0]);
    clean_validation();

    axios.post($('form#ticket-save').attr('action'), form_data)
        .then((response) => {
            $('#modal-create-ticket').modal('hide');
            // $('.modal-backdrop').remove();
            $('.file-upload-modal').val('');
            $('form#ticket-save').trigger('reset');
            if($('#ticket-page').length) {
                refresh('', response.data.search_url, true);
            }
            toast(response.data.toast_type, response.data.toast_message, response.data.toast_title);
        })
        .catch((error) => {
            const errors = error.response.data.errors;
            $.each(errors, (k, v) => {
                $("input.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("select.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
                $("textarea.on-modal[name='" + k + "']").parent().addClass('has-error').children('span.validation-error').text('[' + v.toString().toLowerCase() + ']');
            });
            $('.has-error')[0].scrollIntoView();
        })
        .then(() => {
            spinner(TURN_OFF, '.spinner');
        });
});